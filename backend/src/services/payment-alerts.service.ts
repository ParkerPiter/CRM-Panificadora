import type { Prisma, PrismaClient } from '@prisma/client';
import { daysElapsedSince, toUtcDateOnly } from '../utils/dates';
import type { DbClient, NotificationsService } from './notifications.service';

const DEFAULT_CONFIG_CODE = 'UNPAID_ORDER_ALERT';
const DEFAULT_DAYS_THRESHOLD = 5;
const DEFAULT_MORNING_HOUR = 7;
const DEFAULT_EVENING_HOUR = 20;

export interface UpdatePaymentAlertConfigInput {
  daysThreshold?: number;
  morningHour?: number;
  eveningHour?: number;
  isActive?: boolean;
}

export interface ListPendingPaymentAlertsOptions {
  skip: number;
  take: number;
  sort?: 'asc' | 'desc';
  onlyExceeded?: boolean;
  referenceNow?: Date;
}

export class PaymentAlertsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications: NotificationsService
  ) {}

  async getConfig() {
    const existing = await this.prisma.paymentAlertConfig.findUnique({
      where: { code: DEFAULT_CONFIG_CODE },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.paymentAlertConfig.create({
      data: {
        code: DEFAULT_CONFIG_CODE,
        daysThreshold: DEFAULT_DAYS_THRESHOLD,
        morningHour: DEFAULT_MORNING_HOUR,
        eveningHour: DEFAULT_EVENING_HOUR,
        isActive: true,
      },
    });
  }

  async updateConfig(input: UpdatePaymentAlertConfigInput, actorId: string) {
    const current = await this.getConfig();
    return this.prisma.paymentAlertConfig.update({
      where: { id: current.id },
      data: {
        ...(input.daysThreshold !== undefined ? { daysThreshold: input.daysThreshold } : {}),
        ...(input.morningHour !== undefined ? { morningHour: input.morningHour } : {}),
        ...(input.eveningHour !== undefined ? { eveningHour: input.eveningHour } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedBy: actorId,
      },
    });
  }

  async registerPendingForSale(
    db: DbClient,
    params: {
      saleId: string;
      clientId: string;
      sellerId: string;
      generatedAt?: Date;
    }
  ) {
    return db.paymentPendingRecord.create({
      data: {
        saleId: params.saleId,
        clientId: params.clientId,
        sellerId: params.sellerId,
        status: 'PENDIENTE',
        generatedAt: params.generatedAt ?? new Date(),
      },
    });
  }

  async resolveForSale(
    db: DbClient,
    saleId: string,
    resolution: 'PAGADA' | 'CANCELADA'
  ): Promise<void> {
    await db.paymentPendingRecord.updateMany({
      where: {
        saleId,
        status: { in: ['PENDIENTE', 'ALERTADA'] },
      },
      data: {
        status: resolution,
        resolvedAt: new Date(),
      },
    });
  }

  /**
   * Evaluates all unpaid order records against the editable daysThreshold (X days)
   * and notifies CONTABILIDAD and SUPERADMIN (without WebSockets).
   */
  async checkAndNotifyOverduePayments(referenceNow: Date = new Date()): Promise<{
    checkedCount: number;
    alertedCount: number;
    daysThreshold: number;
  }> {
    const config = await this.getConfig();
    if (!config.isActive) {
      return {
        checkedCount: 0,
        alertedCount: 0,
        daysThreshold: config.daysThreshold,
      };
    }

    const candidates = await this.prisma.paymentPendingRecord.findMany({
      where: {
        status: { in: ['PENDIENTE', 'ALERTADA'] },
        sale: {
          paymentStatus: { not: 'PAGADA' },
          status: { not: 'RECHAZADA' },
        },
      },
      include: {
        sale: { select: { id: true, saleCode: true, totalUsd: true, totalBs: true } },
        client: { select: { id: true, name: true, taxId: true } },
        seller: { select: { id: true, fullName: true } },
      },
    });

    const todayUtcStart = toUtcDateOnly(referenceNow);
    let alertedCount = 0;

    for (const record of candidates) {
      const pendingDays = daysElapsedSince(record.generatedAt, referenceNow);
      if (pendingDays < config.daysThreshold) {
        continue;
      }

      if (record.lastAlertedAt && record.lastAlertedAt >= todayUtcStart) {
        continue;
      }

      await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.paymentPendingRecord.update({
          where: { id: record.id },
          data: {
            status: 'ALERTADA',
            lastAlertedAt: referenceNow,
          },
        });

        await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
          type: 'PAYMENT_OVERDUE',
          title: `Pago pendiente (${pendingDays} días) — ${record.client.name}`,
          message: `La orden ${record.sale.saleCode} del cliente ${record.client.name} (${record.client.taxId}) lleva ${pendingDays} días sin pagar (umbral configurado: ${config.daysThreshold} días). Vendedor: ${record.seller.fullName}.`,
          referenceId: record.saleId,
        });
      });

      alertedCount += 1;
    }

    return {
      checkedCount: candidates.length,
      alertedCount,
      daysThreshold: config.daysThreshold,
    };
  }

  /**
   * Lists pending payment records organized by pending days since generation.
   */
  async listPendingOrganized(options: ListPendingPaymentAlertsOptions) {
    const referenceNow = options.referenceNow ?? new Date();
    const config = await this.getConfig();

    const records = await this.prisma.paymentPendingRecord.findMany({
      where: {
        status: { in: ['PENDIENTE', 'ALERTADA'] },
        sale: {
          paymentStatus: { not: 'PAGADA' },
          status: { not: 'RECHAZADA' },
        },
      },
      include: {
        sale: {
          select: {
            id: true,
            saleCode: true,
            status: true,
            paymentStatus: true,
            totalUsd: true,
            totalBs: true,
            dueDate: true,
            creditCondition: true,
            creditDays: true,
          },
        },
        client: { select: { id: true, name: true, taxId: true, phone: true } },
        seller: { select: { id: true, fullName: true, username: true } },
      },
    });

    const enriched = records.map((record) => {
      const pendingDays = daysElapsedSince(record.generatedAt, referenceNow);
      return {
        id: record.id,
        saleId: record.saleId,
        saleCode: record.sale.saleCode,
        saleStatus: record.sale.status,
        paymentStatus: record.sale.paymentStatus,
        alertStatus: record.status,
        creditCondition: record.sale.creditCondition,
        creditDays: record.sale.creditDays,
        dueDate: record.sale.dueDate,
        totalUsd: Number(record.sale.totalUsd),
        totalBs: record.sale.totalBs !== null ? Number(record.sale.totalBs) : null,
        client: record.client,
        seller: record.seller,
        generatedAt: record.generatedAt,
        lastAlertedAt: record.lastAlertedAt,
        pendingDays,
        exceedsThreshold: pendingDays >= config.daysThreshold,
      };
    });

    const filtered = options.onlyExceeded
      ? enriched.filter((item) => item.exceedsThreshold)
      : enriched;

    const direction = options.sort === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      if (a.pendingDays !== b.pendingDays) {
        return (a.pendingDays - b.pendingDays) * direction;
      }
      return (a.generatedAt.getTime() - b.generatedAt.getTime()) * -direction;
    });

    const total = filtered.length;
    const paged = filtered.slice(options.skip, options.skip + options.take);

    return {
      items: paged,
      total,
      config: {
        daysThreshold: config.daysThreshold,
        morningHour: config.morningHour,
        eveningHour: config.eveningHour,
        isActive: config.isActive,
      },
    };
  }
}
