import type { Prisma, PrismaClient } from '@prisma/client';
import type { MovementType } from '../types/domain';
import { applyAtomicStockMovement } from './inventory-stock.helper';
import { NotificationsService } from './notifications.service';

export interface LoadInventoryInput {
  productId: string;
  quantityDelta: number;
  movementType?: 'CARGA_INICIAL' | 'REABASTECIMIENTO' | 'AJUSTE_MANUAL';
  notes?: string;
}

export interface ListMovementsFilters {
  productId?: string;
  movementType?: MovementType;
  from?: Date;
  to?: Date;
}

export class InventoryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications: NotificationsService
  ) {}

  async loadStock(input: LoadInventoryInput, actorId: string) {
    const movementType: MovementType =
      input.movementType ??
      (input.quantityDelta >= 0 ? 'REABASTECIMIENTO' : 'AJUSTE_MANUAL');

    return this.prisma.$transaction((tx) =>
      applyAtomicStockMovement(tx, this.notifications, {
        productId: input.productId,
        quantityDelta: input.quantityDelta,
        movementType,
        createdBy: actorId,
        notes: input.notes ?? 'Carga/ajuste manual de inventario',
      })
    );
  }

  async listMovements(skip: number, take: number, filters: ListMovementsFilters = {}) {
    const where: Prisma.InventoryMovementWhereInput = {
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(filters.movementType ? { movementType: filters.movementType } : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        include: {
          product: { select: { id: true, sku: true, name: true } },
          creator: { select: { id: true, fullName: true, role: true } },
          referenceSale: { select: { id: true, saleCode: true } },
          referenceReturn: { select: { id: true, returnCode: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);

    return { items, total };
  }

  async getRealtimeInventory(lowStockOnly = false) {
    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { name: 'asc' },
    });

    const mapped = products.map((product) => {
      const currentStock = Number(product.currentStock);
      const minStockAlert = Number(product.minStockAlert);
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        unitPriceUsd: Number(product.unitPriceUsd),
        taxRate: Number(product.taxRate),
        currentStock,
        minStockAlert,
        isLowStock: currentStock <= minStockAlert,
        updatedAt: product.updatedAt,
      };
    });

    return lowStockOnly ? mapped.filter((item) => item.isLowStock) : mapped;
  }
}
