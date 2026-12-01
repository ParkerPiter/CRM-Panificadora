import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import type { JwtAccessPayload, UserRole } from '../types/domain';
import { NotFoundError, UnauthorizedError } from '../utils/errors';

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
  };
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export class AuthService {
  constructor(private readonly prisma: PrismaClient) {}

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

    if (!stored || stored.revokedAt !== null || stored.expiresAt <= new Date()) {
      throw new UnauthorizedError('Invalid or expired refresh token', 'invalid_refresh_token');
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
      await tx.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: now },
      });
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
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User not found', 'user_not_found');
    }

    return user;
  }
}
