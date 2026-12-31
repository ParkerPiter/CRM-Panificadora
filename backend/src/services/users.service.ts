import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { UserRole } from '../types/domain';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';

const SALT_ROUNDS = 10;

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
}

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  role?: UserRole;
}

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';

/** Clave temporal de 12 caracteres sin caracteres ambiguos (0/O, 1/l/I), con letras y números. */
function generateTemporaryPassword(): string {
  const pick = (alphabet: string) => alphabet[crypto.randomInt(alphabet.length)]!;
  const chars = [pick(DIGITS), pick(DIGITS), pick(LETTERS.slice(0, 23))];
  while (chars.length < 12) chars.push(pick(LETTERS + DIGITS));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export interface ListUsersFilters {
  role?: UserRole;
  includeInactive?: boolean;
}

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  deletedAt: true,
  mustChangePassword: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export class UsersService {
  constructor(private readonly prisma: PrismaClient) {}

  async listUsers(skip: number, take: number, filters: ListUsersFilters = {}) {
    const where: Prisma.UserWhereInput = {
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.includeInactive ? {} : { isActive: true, deletedAt: null }),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_PUBLIC_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  async createUser(input: CreateUserInput) {
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();

    const duplicate = await this.prisma.user.findFirst({
      where: {
        OR: [{ username }, { email }],
      },
      select: { id: true, username: true, email: true },
    });

    if (duplicate) {
      if (duplicate.email === email) {
        throw new ConflictError('Email already registered', 'email_taken');
      }
      throw new ConflictError('Username already registered', 'username_taken');
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    return this.prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
        fullName: input.fullName.trim(),
        role: input.role,
      },
      select: USER_PUBLIC_SELECT,
    });
  }

  /**
   * Performs a soft delete on a user so historical sales, clients, invoices, and
   * inventory movements remain intact while invalidating active refresh tokens.
   */
  async softDeleteUser(userId: string, actorId: string) {
    if (userId === actorId) {
      throw new BadRequestError('Cannot deactivate your own account', 'cannot_self_delete');
    }

    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.deletedAt !== null) {
      throw new NotFoundError('User not found', 'user_not_found');
    }
    await this.assertNotLastSuperadmin(existing, 'Cannot deactivate the last active superadmin');

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      return tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          deletedAt: now,
        },
        select: USER_PUBLIC_SELECT,
      });
    });
  }

  /** Impide dejar el sistema sin ningún Superadmin activo. */
  private async assertNotLastSuperadmin(
    target: { id: string; role: string; isActive: boolean; deletedAt: Date | null },
    message: string
  ): Promise<void> {
    if (target.role !== 'SUPERADMIN' || !target.isActive || target.deletedAt !== null) return;
    const others = await this.prisma.user.count({
      where: { role: 'SUPERADMIN', isActive: true, deletedAt: null, id: { not: target.id } },
    });
    if (others === 0) {
      throw new BadRequestError(message, 'last_superadmin');
    }
  }

  private async findLiveUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('User not found', 'user_not_found');
    }
    return user;
  }

  /** Edita nombre, correo y rol. El usuario (username) no cambia. */
  async updateUser(userId: string, actorId: string, input: UpdateUserInput) {
    const existing = await this.findLiveUser(userId);
    if (existing.deletedAt !== null) {
      throw new NotFoundError('User not found', 'user_not_found');
    }

    const data: Prisma.UserUpdateInput = {};
    if (input.fullName !== undefined) data.fullName = input.fullName.trim();

    if (input.email !== undefined) {
      const email = input.email.trim().toLowerCase();
      if (email !== existing.email) {
        const taken = await this.prisma.user.findFirst({ where: { email } });
        if (taken && taken.id !== userId) {
          throw new ConflictError('Email already registered', 'email_taken');
        }
        data.email = email;
      }
    }

    const roleChanged = input.role !== undefined && input.role !== existing.role;
    if (roleChanged) {
      if (userId === actorId) {
        throw new BadRequestError('Cannot change your own role', 'cannot_change_own_role');
      }
      await this.assertNotLastSuperadmin(existing, 'Cannot remove the last active superadmin');
      data.role = input.role;
    }

    return this.prisma.$transaction(async (tx) => {
      if (roleChanged) {
        // El rol viaja en la sesión: se cierra para que entre con los permisos nuevos.
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.user.update({ where: { id: userId }, data, select: USER_PUBLIC_SELECT });
    });
  }

  async reactivateUser(userId: string) {
    const existing = await this.findLiveUser(userId);
    if (existing.isActive && existing.deletedAt === null) {
      throw new BadRequestError('User is already active', 'user_already_active');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive: true, deletedAt: null },
      select: USER_PUBLIC_SELECT,
    });
  }

  /**
   * Genera una clave temporal, obliga a cambiarla en el siguiente ingreso y cierra sus sesiones.
   * La clave solo se devuelve aquí: no se guarda ni se registra.
   */
  async resetPassword(userId: string, actorId: string): Promise<{ temporaryPassword: string }> {
    if (userId === actorId) {
      throw new BadRequestError('Use change password for your own account', 'cannot_reset_own_password');
    }
    const existing = await this.findLiveUser(userId);
    if (!existing.isActive || existing.deletedAt !== null) {
      throw new BadRequestError('Reactivate the user before resetting the password', 'user_inactive');
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: true },
      });
    });
    return { temporaryPassword };
  }
}
