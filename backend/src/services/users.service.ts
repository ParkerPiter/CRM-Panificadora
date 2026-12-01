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
}
