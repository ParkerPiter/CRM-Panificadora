import type { Prisma } from '@prisma/client';
import type { MovementType } from '../types/domain';
import { ConflictError, NotFoundError } from '../utils/errors';
import { roundMoney } from '../utils/money';
import type { NotificationsService } from './notifications.service';

interface LockedProductRow {
  id: string;
  name: string;
  current_stock: unknown;
  min_stock_alert: unknown;
}

export interface StockAdjustmentInput {
  productId: string;
  quantityDelta: number;
  movementType: MovementType;
  createdBy: string;
  referenceSaleId?: string | null;
  referenceReturnId?: string | null;
  notes?: string | null;
}

export interface StockAdjustmentResult {
  productId: string;
  productName: string;
  previousStock: number;
  newStock: number;
  minStockAlert: number;
  isLowStock: boolean;
}

/**
 * Atomically locks a product row (FOR UPDATE), validates non-negative stock,
 * updates current_stock, records an inventory_movement, and emits a LOW_STOCK
 * notification if stock falls to or below min_stock_alert.
 */
export async function applyAtomicStockMovement(
  tx: Prisma.TransactionClient,
  notifications: NotificationsService,
  input: StockAdjustmentInput
): Promise<StockAdjustmentResult> {
  const rows = await tx.$queryRaw<LockedProductRow[]>`
    SELECT id, name, current_stock, min_stock_alert
    FROM products
    WHERE id = ${input.productId}::uuid AND deleted_at IS NULL
    FOR UPDATE
  `;

  const locked = rows[0];
  if (!locked) {
    throw new NotFoundError(`Product ${input.productId} not found`, 'product_not_found');
  }

  const previousStock = roundMoney(Number(locked.current_stock));
  const minStockAlert = roundMoney(Number(locked.min_stock_alert));
  const newStock = roundMoney(previousStock + input.quantityDelta);

  if (newStock < 0) {
    throw new ConflictError(
      `Insufficient stock for ${locked.name}: available ${previousStock}, requested ${Math.abs(
        input.quantityDelta
      )}`,
      'insufficient_stock'
    );
  }

  await tx.product.update({
    where: { id: input.productId },
    data: { currentStock: newStock },
  });

  await tx.inventoryMovement.create({
    data: {
      productId: input.productId,
      movementType: input.movementType,
      quantityDelta: roundMoney(input.quantityDelta),
      previousStock,
      newStock,
      referenceSaleId: input.referenceSaleId ?? null,
      referenceReturnId: input.referenceReturnId ?? null,
      createdBy: input.createdBy,
      notes: input.notes ?? null,
    },
  });

  const isLowStock = newStock <= minStockAlert;
  if (isLowStock && input.quantityDelta < 0) {
    await notifications.notifyRoles(tx, ['SUPERADMIN', 'CONTABILIDAD'], {
      type: 'LOW_STOCK',
      title: `Alerta de inventario bajo: ${locked.name}`,
      message: `El producto "${locked.name}" tiene stock actual de ${newStock} unidades (mínimo configurado: ${minStockAlert}).`,
      referenceId: input.productId,
    });
  }

  return {
    productId: input.productId,
    productName: locked.name,
    previousStock,
    newStock,
    minStockAlert,
    isLowStock,
  };
}
