import type { PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface CreateCreditLevelInput {
  code: string;
  name: string;
  creditDays?: number | null;
  description?: string | null;
}

export interface UpdateCreditLevelInput {
  name?: string;
  creditDays?: number | null;
  description?: string | null;
  isActive?: boolean;
}

export class CreditLevelsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(includeInactive = false) {
    return this.prisma.creditLevel.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ creditDays: 'asc' }, { code: 'asc' }],
    });
  }

  async create(input: CreateCreditLevelInput) {
    const normalizedCode = input.code.trim().toUpperCase();
    const existing = await this.prisma.creditLevel.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      throw new ConflictError('Credit level code already exists', 'credit_level_code_taken');
    }

    return this.prisma.creditLevel.create({
      data: {
        code: normalizedCode,
        name: input.name.trim(),
        creditDays: input.creditDays ?? null,
        description: input.description ?? null,
      },
    });
  }

  async update(id: string, input: UpdateCreditLevelInput) {
    const existing = await this.prisma.creditLevel.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Credit level not found', 'credit_level_not_found');
    }

    return this.prisma.creditLevel.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.creditDays !== undefined ? { creditDays: input.creditDays } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }
}
