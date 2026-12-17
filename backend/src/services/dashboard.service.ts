import type { PrismaClient } from '@prisma/client';
import { toUtcDateOnly } from '../utils/dates';
import { roundMoney, roundToDecimals } from '../utils/money';
import type { ExchangeRateService } from './exchange-rate.service';

export type ClientModalityCategory =
  | 'Factura Fiscal'
  | 'Nota de Despacho'
  | 'Ambos (Fiscal + Nota)'
  | 'Pendiente';

const MODALITY_ORDER: ClientModalityCategory[] = [
  'Factura Fiscal',
  'Nota de Despacho',
  'Ambos (Fiscal + Nota)',
  'Pendiente',
];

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

  /**
   * Builds the cross-tabulated client summary (Modality from Sales/Invoices vs Payment Condition)
   * matching the RESUMEN sheet for Contabilidad & Superadmin dashboards.
   */
  async getClientsSummary(sellerId?: string) {
    const [clients, creditLevels] = await Promise.all([
      this.prisma.client.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          ...(sellerId ? { sellerId } : {}),
        },
        include: {
          creditLevel: { select: { id: true, code: true, name: true, creditDays: true } },
          seller: { select: { id: true, fullName: true } },
          sales: {
            where: {
              status: { in: ['APROBADA_NOTA_COMUN', 'APROBADA_NOTA_FISCAL'] },
            },
            select: {
              status: true,
              invoice: { select: { invoiceType: true } },
            },
          },
        },
      }),
      this.prisma.creditLevel.findMany({
        where: { isActive: true },
        orderBy: [{ creditDays: 'asc' }, { code: 'asc' }],
      }),
    ]);

    const conditionColumns = Array.from(
      new Set([...creditLevels.map((l) => l.name), 'Sin asignar'])
    );

    const matrix = new Map<ClientModalityCategory, Map<string, number>>();
    for (const mod of MODALITY_ORDER) {
      const rowMap = new Map<string, number>();
      for (const col of conditionColumns) {
        rowMap.set(col, 0);
      }
      matrix.set(mod, rowMap);
    }

    const sellerBuckets = new Map<
      string,
      {
        sellerId: string;
        sellerName: string;
        totalClients: number;
        facturaFiscal: number;
        notaDespacho: number;
        ambos: number;
        pendiente: number;
      }
    >();

    for (const client of clients) {
      let hasFiscal = false;
      let hasNotaComun = false;

      for (const sale of client.sales) {
        const invType = sale.invoice?.invoiceType;
        if (invType === 'NOTA_FISCAL' || sale.status === 'APROBADA_NOTA_FISCAL') {
          hasFiscal = true;
        }
        if (invType === 'NOTA_COMUN' || sale.status === 'APROBADA_NOTA_COMUN') {
          hasNotaComun = true;
        }
      }

      let category: ClientModalityCategory = 'Pendiente';
      if (hasFiscal && hasNotaComun) {
        category = 'Ambos (Fiscal + Nota)';
      } else if (hasFiscal) {
        category = 'Factura Fiscal';
      } else if (hasNotaComun) {
        category = 'Nota de Despacho';
      }

      const conditionLabel = client.creditLevel?.name ?? 'Sin asignar';
      if (!conditionColumns.includes(conditionLabel)) {
        conditionColumns.push(conditionLabel);
      }

      const rowMap = matrix.get(category)!;
      rowMap.set(conditionLabel, (rowMap.get(conditionLabel) ?? 0) + 1);

      let sBucket = sellerBuckets.get(client.sellerId);
      if (!sBucket) {
        sBucket = {
          sellerId: client.sellerId,
          sellerName: client.seller?.fullName ?? '',
          totalClients: 0,
          facturaFiscal: 0,
          notaDespacho: 0,
          ambos: 0,
          pendiente: 0,
        };
        sellerBuckets.set(client.sellerId, sBucket);
      }
      sBucket.totalClients += 1;
      if (category === 'Factura Fiscal') sBucket.facturaFiscal += 1;
      else if (category === 'Nota de Despacho') sBucket.notaDespacho += 1;
      else if (category === 'Ambos (Fiscal + Nota)') sBucket.ambos += 1;
      else sBucket.pendiente += 1;
    }

    const totalActiveClients = clients.length;
    const totalsByCondition: Record<string, number> = {};
    for (const col of conditionColumns) {
      totalsByCondition[col] = 0;
    }

    const crossTabRows = MODALITY_ORDER.map((modality) => {
      const rowMap = matrix.get(modality)!;
      const byPaymentCondition: Record<string, number> = {};
      let rowTotal = 0;
      for (const col of conditionColumns) {
        const count = rowMap.get(col) ?? 0;
        byPaymentCondition[col] = count;
        totalsByCondition[col] = (totalsByCondition[col] ?? 0) + count;
        rowTotal += count;
      }

      return {
        modalidad: modality,
        byPaymentCondition,
        totalClients: rowTotal,
        participationPct:
          totalActiveClients > 0
            ? roundToDecimals((rowTotal / totalActiveClients) * 100, 1)
            : 0,
      };
    });

    const getRowTotal = (m: ClientModalityCategory) =>
      crossTabRows.find((r) => r.modalidad === m)?.totalClients ?? 0;

    return {
      kpis: {
        totalActiveClients,
        soloFacturaFiscal: getRowTotal('Factura Fiscal'),
        soloNotaDespacho: getRowTotal('Nota de Despacho'),
        ambosDocumentos: getRowTotal('Ambos (Fiscal + Nota)'),
        sinDefinir: getRowTotal('Pendiente'),
      },
      paymentConditions: conditionColumns,
      crossTab: {
        rows: crossTabRows,
        totalGeneral: {
          modalidad: 'TOTAL GENERAL',
          byPaymentCondition: totalsByCondition,
          totalClients: totalActiveClients,
          participationPct: totalActiveClients > 0 ? 100.0 : 0,
        },
      },
      bySeller: Array.from(sellerBuckets.values()).sort((a, b) =>
        a.sellerName.localeCompare(b.sellerName)
      ),
    };
  }
}
