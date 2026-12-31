import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import type { JwtAccessPayload, UserRole } from '../types/domain';
import type { MailerService } from '../infrastructure/mailer.service';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../utils/errors';

const SALT_ROUNDS = 10;
// Dos peticiones simultáneas pueden traer el mismo refresh token. La segunda se acepta si la rotación
// ocurrió hace menos de esto; pasado ese tiempo, reutilizar un token cambiado es un error.
const REFRESH_GRACE_MS = 10_000;
const RESET_TOKEN_TTL_MINUTES = 60;
const FORGOT_PASSWORD_MESSAGE =
  'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresInMinutes: number;
  user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
    mustChangePassword?: boolean;
  };
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly mailer?: MailerService
  ) {}

  private signAccessToken(user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
  }): string {
    const payload: JwtAccessPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      type: 'access',
    };

    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: `${env.JWT_ACCESS_TTL_MINUTES}m`,
    });
  }

  private async issueTokenPair(user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
    mustChangePassword?: boolean;
  }): Promise<AuthTokensResponse> {
    const accessToken = this.signAccessToken(user);
    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * MS_PER_DAY);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresInMinutes: env.JWT_ACCESS_TTL_MINUTES,
      user,
    };
  }

  /**
   * Authenticates an employee by either email or username plus password.
   */
  async login(identifier: string, password: string): Promise<AuthTokensResponse> {
    const normalized = identifier.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: normalized }, { username: normalized }],
      },
    });

    if (!user || !user.isActive || user.deletedAt !== null) {
      throw new UnauthorizedError('Invalid credentials or inactive account', 'invalid_credentials');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedError('Invalid credentials or inactive account', 'invalid_credentials');
    }

    return this.issueTokenPair({
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      mustChangePassword: user.mustChangePassword,
    });
  }

  /**
   * Validates and rotates a refresh token, issuing a fresh token pair.
   */
  async refresh(rawRefreshToken: string): Promise<AuthTokensResponse> {
    const tokenHash = hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { tokenHash },
      include: { user: true },
    });

    const invalid = () =>
      new UnauthorizedError('Invalid or expired refresh token', 'invalid_refresh_token');
    const rotatedJustNow = (rotatedAt: Date | null | undefined) =>
      rotatedAt instanceof Date && Date.now() - rotatedAt.getTime() <= REFRESH_GRACE_MS;

    if (!stored || stored.expiresAt <= new Date()) {
      throw invalid();
    }
    // Revocado por logout, baja o cambio de clave: nunca se acepta. Cambiado por rotación: solo en la ventana de gracia.
    if (stored.revokedAt !== null && !rotatedJustNow(stored.rotatedAt)) {
      throw invalid();
    }

    const { user } = stored;
    if (!user.isActive || user.deletedAt !== null) {
      throw new UnauthorizedError('User account is inactive or deactivated', 'account_inactive');
    }

    const now = new Date();
    const newRawRefreshToken = crypto.randomBytes(48).toString('hex');
    const newTokenHash = hashToken(newRawRefreshToken);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * MS_PER_DAY);

    await this.prisma.$transaction(async (tx) => {
      // Reclamo atómico: solo una petición logra revocar el token. Si perdió, comprueba que fue una rotación reciente.
      const claimed = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: now, rotatedAt: now },
      });
      if (claimed.count === 0) {
        const current = await tx.refreshToken.findFirst({ where: { id: stored.id } });
        if (!current || !rotatedJustNow(current.rotatedAt)) {
          throw invalid();
        }
      }
      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: newTokenHash,
          expiresAt,
        },
      });
    });

    const userSummary = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      mustChangePassword: user.mustChangePassword,
    };

    return {
      accessToken: this.signAccessToken(userSummary),
      refreshToken: newRawRefreshToken,
      expiresInMinutes: env.JWT_ACCESS_TTL_MINUTES,
      user: userSummary,
    };
  }

  async logout(userId: string, rawRefreshToken?: string): Promise<void> {
    const now = new Date();
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash, revokedAt: null },
        data: { revokedAt: now },
      });
      return;
    }

    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  /** Revoca todas las sesiones del usuario, salvo la indicada (la que está haciendo el cambio). */
  private async revokeSessions(
    db: Pick<PrismaClient, 'refreshToken'>,
    userId: string,
    keepRawRefreshToken?: string
  ): Promise<void> {
    const keepHash = keepRawRefreshToken ? hashToken(keepRawRefreshToken) : null;
    await db.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(keepHash ? { tokenHash: { not: keepHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Cambio de clave de la propia persona: exige la actual. Cierra las demás sesiones.
   * Los errores son 400 (no 401) para que el frontend no los confunda con una sesión vencida.
   */
  async changePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string; refreshToken?: string }
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive || user.deletedAt !== null) {
      throw new UnauthorizedError('User account is inactive or deactivated', 'account_inactive');
    }

    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new BadRequestError('Current password is incorrect', 'current_password_invalid');
    }
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestError('The new password must be different', 'same_password');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      });
      await this.revokeSessions(tx, userId, input.refreshToken);
    });
  }

  /**
   * Recuperación: siempre responde lo mismo para no revelar qué correos existen.
   * El envío nunca rompe la respuesta; si falla, la persona puede pedirlo otra vez.
   */
  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findFirst({
      where: { email: email.trim().toLowerCase() },
    });

    if (user && user.isActive && user.deletedAt === null) {
      try {
        const rawToken = crypto.randomBytes(32).toString('hex');
        await this.prisma.$transaction(async (tx) => {
          await tx.passwordResetToken.updateMany({
            where: { userId: user.id, usedAt: null },
            data: { usedAt: new Date() },
          });
          await tx.passwordResetToken.create({
            data: {
              userId: user.id,
              tokenHash: hashToken(rawToken),
              expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
            },
          });
        });

        const base = env.FRONTEND_URL.replace(/\/+$/, '');
        await this.mailer?.sendPasswordResetEmail({
          to: user.email,
          fullName: user.fullName,
          link: `${base}/auth/v1/restablecer?token=${rawToken}`,
          expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
        });
      } catch (error) {
        console.error('Password reset request failed', (error as Error).message);
      }
    }

    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPasswordWithToken(rawToken: string, newPassword: string): Promise<void> {
    const invalid = () =>
      new BadRequestError('The link is invalid or has expired', 'invalid_reset_token');

    const stored = await this.prisma.passwordResetToken.findFirst({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });
    if (!stored || stored.usedAt !== null || stored.expiresAt <= new Date()) {
      throw invalid();
    }
    const { user } = stored;
    if (!user.isActive || user.deletedAt !== null) {
      throw invalid();
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, mustChangePassword: false },
      });
      await this.revokeSessions(tx, user.id);
    });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User not found', 'user_not_found');
    }

    return user;
  }
}
