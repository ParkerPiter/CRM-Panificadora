import type { PrismaClient } from '@prisma/client';
import { toUtcDateOnly } from '../utils/dates';
import { roundMoney } from '../utils/money';
import type { ExchangeRateService } from './exchange-rate.service';

export class DashboardService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly exchangeRates: ExchangeRateService
  ) {}

  async getSummary(referenceNow: Date = new Date()) {
    const startOfDay = toUtcDateOnly(referenceNow);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [
      todaySales,
      todayRate,
      groupedSaleItems,
      activeProducts,
      pendingApprovalsCount,
      pendingEditRequestsCount,
      unreviewedReturnsCount,
      clientsWithoutCreditCount,
    ] = await Promise.all([
      this.prisma.sale.findMany({
        where: {
          createdAt: { gte: startOfDay, lt: endOfDay },
          status: { not: 'RECHAZADA' },
        },
        select: {
          id: true,
          totalUsd: true,
          totalBs: true,
        },
      }),
      this.exchangeRates.getTodayRate(referenceNow),
      this.prisma.saleItem.groupBy({
        by: ['productId'],
        where: {
          sale: {
            status: { not: 'RECHAZADA' },
          },
        },
        _sum: { quantity: true, totalUsd: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
      this.prisma.product.findMany({
        where: { deletedAt: null, isActive: true },
        select: {
          id: true,
          sku: true,
          name: true,
          currentStock: true,
          minStockAlert: true,
        },
        orderBy: { currentStock: 'asc' },
      }),
      this.prisma.sale.count({ where: { status: 'PENDIENTE_APROBACION' } }),
      this.prisma.editRequest.count({ where: { status: 'PENDIENTE' } }),
      this.prisma.return.count({ where: { status: 'REGISTRADA' } }),
      this.prisma.client.count({
        where: { deletedAt: null, isActive: true, hasCreditLevel: false },
      }),
    ]);

    const totalUsdToday = roundMoney(
      todaySales.reduce((acc, s) => acc + Number(s.totalUsd), 0)
    );
    const totalBsToday = roundMoney(
      todaySales.reduce(
        (acc, s) => acc + (s.totalBs !== null ? Number(s.totalBs) : Number(s.totalUsd) * todayRate.usdToBs),
        0
      )
    );

    const topProductIds = groupedSaleItems.map((g) => g.productId);
    const topProductsMeta =
      topProductIds.length > 0
        ? await this.prisma.product.findMany({
            where: { id: { in: topProductIds } },
            select: { id: true, sku: true, name: true },
          })
        : [];
    const productMap = new Map(topProductsMeta.map((p) => [p.id, p]));

    const topRequestedProducts = groupedSaleItems.map((group) => {
      const meta = productMap.get(group.productId);
      return {
        productId: group.productId,
        sku: meta?.sku ?? '',
        name: meta?.name ?? '',
        totalQuantity: roundMoney(Number(group._sum.quantity ?? 0)),
        totalUsd: roundMoney(Number(group._sum.totalUsd ?? 0)),
      };
    });

    const lowStockAlerts = activeProducts
      .filter((p) => Number(p.currentStock) <= Number(p.minStockAlert))
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        currentStock: Number(p.currentStock),
        minStockAlert: Number(p.minStockAlert),
      }));

    return {
      date: startOfDay.toISOString().slice(0, 10),
      exchangeRateBs: todayRate.usdToBs,
      todaySales: {
        count: todaySales.length,
        totalUsd: totalUsdToday,
        totalBs: totalBsToday,
      },
      topRequestedProducts,
      lowStockAlerts,
      operationalQueues: {
        pendingApprovalsCount,
        pendingEditRequestsCount,
        unreviewedReturnsCount,
        clientsWithoutCreditCount,
      },
    };
  }
}
