import type { Prisma, PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import type { AuthenticatedUser, ReturnStatus } from '../types/domain';
import { generateReturnCode } from '../utils/codes';
import { daysElapsedSince, isWithinReturnWindow } from '../utils/dates';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../utils/errors';
import { roundMoney } from '../utils/money';
import { applyAtomicStockMovement } from './inventory-stock.helper';
import type { NotificationsService } from './notifications.service';

export interface CreateReturnItemInput {
  productId: string;
  quantity: number;
  notes?: string;
}

export interface CreateReturnInput {
  saleId: string;
  clientId: string;
  reason?: string;
  notes?: string;
  items: CreateReturnItemInput[];
}

export interface ListReturnsFilters {
  status?: ReturnStatus;
  clientId?: string;
  sellerId?: string;
}

const APPROVED_SALE_STATUSES = ['APROBADA_NOTA_COMUN', 'APROBADA_NOTA_FISCAL'] as const;

export class ReturnsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications: NotificationsService
  ) {}

  async getEligibleSalesForClient(
    clientId: string,
    actor: AuthenticatedUser,
    referenceNow: Date = new Date()
  ) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, deletedAt: null },
    });
    if (!client) {
      throw new NotFoundError('Client not found', 'client_not_found');
    }
    if (actor.role === 'VENDEDOR' && client.sellerId !== actor.id) {
      throw new ForbiddenError('Vendedores can only query their own clients', 'forbidden');
    }

    const sales = await this.prisma.sale.findMany({
      where: {
        clientId,
        status: { in: [...APPROVED_SALE_STATUSES] },
        ...(actor.role === 'VENDEDOR' ? { sellerId: actor.id } : {}),
      },
      include: {
        items: {
          include: { product: { select: { id: true, sku: true, name: true } } },
        },
        returns: {
          include: { items: true },
        },
      },
      orderBy: { deliveredAt: 'desc' },
    });

    return sales
      .filter((sale) =>
        isWithinReturnWindow(
          sale.deliveredAt ?? sale.approvedAt,
          referenceNow,
          env.RETURN_WINDOW_DAYS
        )
      )
      .map((sale) => {
        const referenceDate = (sale.deliveredAt ?? sale.approvedAt)!;
        const alreadyReturnedByProduct = new Map<string, number>();
        for (const ret of sale.returns) {
          for (const retItem of ret.items) {
            const prev = alreadyReturnedByProduct.get(retItem.productId) ?? 0;
            alreadyReturnedByProduct.set(
              retItem.productId,
              roundMoney(prev + Number(retItem.quantity))
            );
          }
        }

        return {
          ...sale,
          daysElapsed: daysElapsedSince(referenceDate, referenceNow),
          remainingReturnWindowDays: Math.max(
            0,
            env.RETURN_WINDOW_DAYS - daysElapsedSince(referenceDate, referenceNow)
          ),
          items: sale.items.map((item) => {
            const returnedQty = alreadyReturnedByProduct.get(item.productId) ?? 0;
            return {
              ...item,
              alreadyReturnedQuantity: returnedQty,
              returnableQuantity: Math.max(0, roundMoney(Number(item.quantity) - returnedQty)),
            };
          }),
        };
      });
  }

  async createReturn(
    input: CreateReturnInput,
    actor: AuthenticatedUser,
    referenceNow: Date = new Date()
  ) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: input.saleId },
      include: {
        client: true,
        items: true,
        returns: { include: { items: true } },
      },
    });

    if (!sale) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (sale.clientId !== input.clientId) {
      throw new UnprocessableEntityError(
        'Sale does not belong to the specified client',
        'sale_client_mismatch'
      );
    }

    if (actor.role === 'VENDEDOR' && sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only register returns for your own sales', 'forbidden');
    }

    if (sale.status !== 'APROBADA_NOTA_COMUN' && sale.status !== 'APROBADA_NOTA_FISCAL') {
      throw new UnprocessableEntityError(
        'Returns can only be registered against approved and delivered sales',
        'sale_not_approved'
      );
    }

    const deliveryDate = sale.deliveredAt ?? sale.approvedAt;
    if (!isWithinReturnWindow(deliveryDate, referenceNow, env.RETURN_WINDOW_DAYS)) {
      throw new UnprocessableEntityError(
        `La devolución no aplica: han transcurrido más de ${env.RETURN_WINDOW_DAYS} días desde la entrega.`,
        'return_window_expired'
      );
    }

    const purchasedMap = new Map<string, number>();
    for (const item of sale.items) {
      purchasedMap.set(item.productId, Number(item.quantity));
    }

    const alreadyReturnedMap = new Map<string, number>();
    for (const ret of sale.returns) {
      for (const retItem of ret.items) {
        const prev = alreadyReturnedMap.get(retItem.productId) ?? 0;
        alreadyReturnedMap.set(retItem.productId, roundMoney(prev + Number(retItem.quantity)));
      }
    }

    const aggregatedRequested = new Map<string, { quantity: number; notes?: string }>();
    for (const item of input.items) {
      const prev = aggregatedRequested.get(item.productId);
      aggregatedRequested.set(item.productId, {
        quantity: roundMoney((prev?.quantity ?? 0) + item.quantity),
        notes: item.notes ?? prev?.notes,
      });
    }

    for (const [productId, reqItem] of aggregatedRequested.entries()) {
      const purchasedQty = purchasedMap.get(productId);
      if (purchasedQty === undefined) {
        throw new UnprocessableEntityError(
          `Product ${productId} was not part of the original sale`,
          'product_not_in_sale'
        );
      }

      const alreadyReturned = alreadyReturnedMap.get(productId) ?? 0;
      const maxReturnable = roundMoney(purchasedQty - alreadyReturned);
      if (reqItem.quantity > maxReturnable) {
        throw new UnprocessableEntityError(
          `Return quantity (${reqItem.quantity}) exceeds remaining returnable quantity (${maxReturnable})`,
          'return_quantity_exceeded'
        );
      }
    }

    const sortedItems = Array.from(aggregatedRequested.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([productId, data]) => ({
        productId,
        quantity: data.quantity,
        notes: data.notes ?? null,
      }));

    const returnCode = generateReturnCode(referenceNow);

    return this.prisma.$transaction(async (tx) => {
      const createdReturn = await tx.return.create({
        data: {
          returnCode,
          saleId: sale.id,
          clientId: sale.clientId,
          sellerId: sale.sellerId,
          tag: 'DEVOLUCION',
          reason: input.reason?.trim() || 'CAMBIO_POR_FRESCURA',
          notes: input.notes ?? null,
          status: 'REGISTRADA',
          items: {
            create: sortedItems,
          },
        },
        include: {
          items: { include: { product: { select: { id: true, sku: true, name: true } } } },
          client: { select: { id: true, name: true, taxId: true } },
          sale: { select: { id: true, saleCode: true } },
        },
      });

      await tx.sale.update({
        where: { id: sale.id },
        data: { hasReturn: true },
      });

      const affectedNames: string[] = [];
      for (const item of sortedItems) {
        const movement = await applyAtomicStockMovement(tx, this.notifications, {
          productId: item.productId,
          quantityDelta: -item.quantity,
          movementType: 'DEVOLUCION',
          referenceSaleId: sale.id,
          referenceReturnId: createdReturn.id,
          createdBy: actor.id,
          notes: `Reposición fresca por devolución ${returnCode} (Venta ${sale.saleCode})`,
        });
        affectedNames.push(`${movement.productName} x${item.quantity}`);
      }

      await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
        type: 'DEVOLUCION',
        title: `[DEVOLUCION] ${returnCode} — ${sale.client.name}`,
        message: `Vendedor ${actor.fullName} registró devolución/cambio por frescura sobre venta ${sale.saleCode}. Stock descontado: ${affectedNames.join(', ')}.`,
        referenceId: createdReturn.id,
      });

      return createdReturn;
    });
  }

  async listReturns(
    skip: number,
    take: number,
    filters: ListReturnsFilters,
    actor: AuthenticatedUser
  ) {
    const effectiveSellerId = actor.role === 'VENDEDOR' ? actor.id : filters.sellerId;

    const where: Prisma.ReturnWhereInput = {
      ...(effectiveSellerId ? { sellerId: effectiveSellerId } : {}),
      ...(filters.clientId ? { clientId: filters.clientId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.return.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, taxId: true } },
          seller: { select: { id: true, fullName: true } },
          sale: { select: { id: true, saleCode: true, deliveredAt: true } },
          items: { include: { product: { select: { id: true, sku: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.return.count({ where }),
    ]);

    return { items, total };
  }

  async reviewReturn(returnId: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.return.findUnique({ where: { id: returnId } });
    if (!existing) {
      throw new NotFoundError('Return record not found', 'return_not_found');
    }

    if (existing.status === 'REVISADA_CONTABILIDAD') {
      throw new ConflictError('Return has already been reviewed', 'return_already_reviewed');
    }

    return this.prisma.return.update({
      where: { id: returnId },
      data: {
        status: 'REVISADA_CONTABILIDAD',
        reviewedBy: actor.id,
        reviewedAt: new Date(),
      },
      include: {
        client: { select: { id: true, name: true } },
        sale: { select: { id: true, saleCode: true } },
        items: { include: { product: { select: { id: true, sku: true, name: true } } } },
      },
    });
  }
}
