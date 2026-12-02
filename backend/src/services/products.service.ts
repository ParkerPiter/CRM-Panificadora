import type { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface CreateOrUpsertProductInput {
  sku: string;
  name: string;
  description?: string | null;
  unitPriceUsd: number;
  taxRate?: number;
  currentStock?: number;
  minStockAlert?: number;
  isActive?: boolean;
}

export interface UpdateProductInput {
  name?: string;
  description?: string | null;
  unitPriceUsd?: number;
  taxRate?: number;
  minStockAlert?: number;
  isActive?: boolean;
}

export class ProductsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(skip: number, take: number, includeInactive = false, q?: string) {
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(includeInactive ? {} : { isActive: true }),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { sku: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take,
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items, total };
  }

  async createOrUpdate(input: CreateOrUpsertProductInput, actorId: string) {
    const normalizedSku = input.sku.trim().toUpperCase();
    const existing = await this.prisma.product.findUnique({
      where: { sku: normalizedSku },
    });

    if (existing) {
      if (existing.deletedAt !== null) {
        throw new ConflictError('Product SKU belongs to a deleted item', 'sku_deleted');
      }
      return this.prisma.product.update({
        where: { id: existing.id },
        data: {
          name: input.name.trim(),
          ...(input.description !== undefined ? { description: input.description } : {}),
          unitPriceUsd: input.unitPriceUsd,
          ...(input.taxRate !== undefined ? { taxRate: input.taxRate } : {}),
          ...(input.minStockAlert !== undefined ? { minStockAlert: input.minStockAlert } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
    }

    const initialStock = input.currentStock ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          sku: normalizedSku,
          name: input.name.trim(),
          description: input.description ?? null,
          unitPriceUsd: input.unitPriceUsd,
          taxRate: input.taxRate ?? 16.0,
          currentStock: initialStock,
          minStockAlert: input.minStockAlert ?? 10,
          isActive: input.isActive ?? true,
        },
      });

      if (initialStock > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: created.id,
            movementType: 'CARGA_INICIAL',
            quantityDelta: initialStock,
            previousStock: 0,
            newStock: initialStock,
            createdBy: actorId,
            notes: 'Carga inicial al crear producto',
          },
        });
      }

      return created;
    });
  }

  async update(id: string, input: UpdateProductInput) {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundError('Product not found', 'product_not_found');
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.unitPriceUsd !== undefined ? { unitPriceUsd: input.unitPriceUsd } : {}),
        ...(input.taxRate !== undefined ? { taxRate: input.taxRate } : {}),
        ...(input.minStockAlert !== undefined ? { minStockAlert: input.minStockAlert } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }
}
