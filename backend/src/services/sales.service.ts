import path from 'node:path';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { PdfService } from '../infrastructure/pdf.service';
import type { StorageService } from '../infrastructure/storage.service';
import type {
  AuthenticatedUser,
  InvoiceType,
  SaleStatus,
  SaleType,
} from '../types/domain';
import { generateInvoiceCode, generateSaleCode } from '../utils/codes';
import { calculateDueDate, toUtcDateOnly } from '../utils/dates';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../utils/errors';
import {
  calculateBsTotalsFromItems,
  calculateSaleTotalsUsd,
  roundMoney,
} from '../utils/money';
import type { ExchangeRateService } from './exchange-rate.service';
import { applyAtomicStockMovement } from './inventory-stock.helper';
import type { NotificationsService } from './notifications.service';
import type { PaymentAlertsService } from './payment-alerts.service';

export interface SaleItemInput {
  productId: string;
  quantity: number;
}

export interface CreateSaleInput {
  clientId: string;
  saleType: SaleType;
  items: SaleItemInput[];
  paymentProofUrl?: string | null;
}

export interface UpdateEditableSaleInput {
  saleType?: SaleType;
  items?: SaleItemInput[];
  paymentProofUrl?: string | null;
}

export interface ListSalesFilters {
  from?: Date;
  to?: Date;
  productId?: string;
  clientId?: string;
  status?: SaleStatus;
  saleType?: SaleType;
  sellerId?: string;
}

export interface ApproveSaleInput {
  decision: 'APPROVE' | 'REJECT';
  invoiceType?: InvoiceType;
}

function aggregateItems(items: SaleItemInput[]): SaleItemInput[] {
  const byProduct = new Map<string, number>();
  for (const item of items) {
    const prev = byProduct.get(item.productId) ?? 0;
    byProduct.set(item.productId, roundMoney(prev + item.quantity));
  }
  return Array.from(byProduct.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export class SalesService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly exchangeRates: ExchangeRateService,
    private readonly notifications: NotificationsService,
    private readonly pdfService: PdfService,
    private readonly storage: StorageService,
    private readonly paymentAlerts?: PaymentAlertsService
  ) {}

  private async prepareSaleLines(items: SaleItemInput[]) {
    const aggregated = aggregateItems(items);
    const productIds = aggregated.map((i) => i.productId);

    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        deletedAt: null,
        isActive: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new UnprocessableEntityError(
        'One or more selected products do not exist or are inactive',
        'invalid_products'
      );
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const calculationLines = aggregated.map((item) => {
      const product = productMap.get(item.productId)!;
      return {
        productId: product.id,
        quantity: item.quantity,
        unitPriceUsd: Number(product.unitPriceUsd),
        // La panificadora no cobra IVA: se ignora la tasa del producto.
        taxRate: 0,
      };
    });

    const totals = calculateSaleTotalsUsd(calculationLines);
    return {
      totals,
      itemsToPersist: totals.items.map((calc, index) => ({
        productId: calculationLines[index]!.productId,
        quantity: calc.quantity,
        unitPriceUsd: calc.unitPriceUsd,
        taxRate: calc.taxRate,
        subtotalUsd: calc.subtotalUsd,
        totalUsd: calc.totalUsd,
      })),
    };
  }

  async createSale(input: CreateSaleInput, actor: AuthenticatedUser) {
    const client = await this.prisma.client.findFirst({
      where: { id: input.clientId, deletedAt: null, isActive: true },
      include: { creditLevel: true },
    });

    if (!client) {
      throw new NotFoundError('Client not found or inactive', 'client_not_found');
    }

    if (actor.role === 'VENDEDOR' && client.sellerId !== actor.id) {
      throw new ForbiddenError('Client does not belong to your assigned cartera', 'forbidden');
    }

    const creditLevelId = client.creditLevel?.isActive ? client.creditLevel.id : null;
    const creditDays = client.creditLevel?.isActive ? (client.creditLevel.creditDays ?? 0) : 0;
    const creditCondition =
      creditDays > 0 && client.creditLevel ? client.creditLevel.code : 'CONTADO';

    const paymentProofUrl = input.paymentProofUrl ?? null;
    if (actor.role === 'VENDEDOR' && creditDays === 0 && !paymentProofUrl) {
      throw new UnprocessableEntityError(
        'Payment proof screenshot is mandatory for cash sales by vendedores',
        'payment_proof_required',
        [
          {
            field: 'paymentProofUrl',
            message: 'Payment proof is required for cash sales',
            code: 'required',
          },
        ]
      );
    }

    const { totals, itemsToPersist } = await this.prepareSaleLines(input.items);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          saleCode: generateSaleCode(),
          sellerId: actor.role === 'VENDEDOR' ? actor.id : client.sellerId,
          clientId: client.id,
          saleType: input.saleType,
          status: 'PENDIENTE_APROBACION',
          paymentProofUrl,
          creditCondition,
          creditLevelId,
          creditDays,
          paymentStatus: paymentProofUrl ? 'PAGADA' : 'PENDIENTE_PAGO',
          subtotalUsd: totals.subtotalUsd,
          taxUsd: totals.taxUsd,
          totalUsd: totals.totalUsd,
          items: {
            create: itemsToPersist,
          },
        },
        include: {
          client: true,
          seller: { select: { id: true, fullName: true, username: true } },
          items: { include: { product: { select: { id: true, sku: true, name: true } } } },
        },
      });

      if (created.paymentStatus === 'PENDIENTE_PAGO' && this.paymentAlerts) {
        await this.paymentAlerts.registerPendingForSale(tx, {
          saleId: created.id,
          clientId: created.clientId,
          sellerId: created.sellerId,
          generatedAt: created.createdAt,
        });
      }

      await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
        type: 'SALE_PENDING',
        title: `Venta ${created.saleCode} por aprobar`,
        message: `${created.seller.fullName} registró la venta ${created.saleCode} de ${created.client.name} (${created.totalUsd} USD) y está pendiente de aprobación.`,
        referenceId: created.id,
      });

      return created;
    });
  }

  async listSales(
    skip: number,
    take: number,
    filters: ListSalesFilters,
    actor: AuthenticatedUser
  ) {
    const effectiveSellerId = actor.role === 'VENDEDOR' ? actor.id : filters.sellerId;

    const where: Prisma.SaleWhereInput = {
      ...(effectiveSellerId ? { sellerId: effectiveSellerId } : {}),
      ...(filters.clientId ? { clientId: filters.clientId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.saleType ? { saleType: filters.saleType } : {}),
      ...(filters.productId ? { items: { some: { productId: filters.productId } } } : {}),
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
      this.prisma.sale.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, taxId: true } },
          seller: { select: { id: true, fullName: true, username: true } },
          invoice: { select: { id: true, invoiceCode: true, invoiceType: true, pdfUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.sale.count({ where }),
    ]);

    return { items, total };
  }

  async getSaleById(saleId: string, actor: AuthenticatedUser) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        client: { include: { creditLevel: true } },
        seller: { select: { id: true, fullName: true, username: true, email: true } },
        items: { include: { product: true } },
        invoice: true,
        editRequests: { orderBy: { createdAt: 'desc' } },
        returns: { include: { items: true }, orderBy: { createdAt: 'desc' } },
      },
    });

    if (!sale) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (actor.role === 'VENDEDOR' && sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only view your own sales', 'forbidden');
    }

    return sale;
  }

  async updateEditableSale(
    saleId: string,
    input: UpdateEditableSaleInput,
    actor: AuthenticatedUser
  ) {
    const existing = await this.prisma.sale.findUnique({ where: { id: saleId } });
    if (!existing) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (actor.role === 'VENDEDOR' && existing.sellerId !== actor.id) {
      throw new ForbiddenError('You can only edit your own sales', 'forbidden');
    }

    if (existing.status !== 'EDICION_HABILITADA') {
      throw new ConflictError(
        'Sale can only be edited when status is EDICION_HABILITADA',
        'sale_not_editable'
      );
    }

    const prepared = input.items ? await this.prepareSaleLines(input.items) : null;

    return this.prisma.$transaction(async (tx) => {
      if (prepared) {
        await tx.saleItem.deleteMany({ where: { saleId } });
      }

      const nextProof =
        input.paymentProofUrl !== undefined ? input.paymentProofUrl : existing.paymentProofUrl;

      return tx.sale.update({
        where: { id: saleId },
        data: {
          ...(input.saleType ? { saleType: input.saleType } : {}),
          ...(input.paymentProofUrl !== undefined
            ? {
                paymentProofUrl: nextProof,
                paymentStatus: nextProof ? 'PAGADA' : 'PENDIENTE_PAGO',
              }
            : {}),
          ...(prepared
            ? {
                subtotalUsd: prepared.totals.subtotalUsd,
                taxUsd: prepared.totals.taxUsd,
                totalUsd: prepared.totals.totalUsd,
                items: { create: prepared.itemsToPersist },
              }
            : {}),
          status: 'PENDIENTE_APROBACION',
        },
        include: {
          items: { include: { product: { select: { id: true, sku: true, name: true } } } },
          client: true,
        },
      });
    });
  }

  async uploadPaymentProof(
    saleId: string,
    payload: { file?: Express.Multer.File; paymentProofUrl?: string },
    actor: AuthenticatedUser
  ) {
    const sale = await this.prisma.sale.findUnique({ where: { id: saleId } });
    if (!sale) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (actor.role === 'VENDEDOR' && sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only upload proofs for your own sales', 'forbidden');
    }

    let finalUrl = payload.paymentProofUrl ?? null;

    if (payload.file) {
      const ext = path.extname(payload.file.originalname) || '.jpg';
      const filename = `proof-${sale.saleCode}-${Date.now()}${ext}`;
      const stored = await this.storage.uploadBuffer(
        'proofs',
        filename,
        payload.file.buffer,
        payload.file.mimetype
      );
      finalUrl = stored.url;
    }

    if (!finalUrl) {
      throw new BadRequestError(
        'Either a proof file or paymentProofUrl must be provided',
        'missing_proof'
      );
    }

    const updated = await this.prisma.sale.update({
      where: { id: saleId },
      data: {
        paymentProofUrl: finalUrl,
        paymentStatus: 'PAGADA',
      },
      select: {
        id: true,
        saleCode: true,
        paymentProofUrl: true,
        paymentStatus: true,
      },
    });

    if (this.paymentAlerts) {
      await this.paymentAlerts.resolveForSale(this.prisma, saleId, 'PAGADA');
    }

    return updated;
  }

  async getDailyBySeller(dateInput?: Date) {
    const start = toUtcDateOnly(dateInput ?? new Date());
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const sales = await this.prisma.sale.findMany({
      where: {
        createdAt: { gte: start, lt: end },
      },
      include: {
        seller: { select: { id: true, fullName: true, username: true } },
        client: { select: { id: true, name: true, taxId: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const grouped = new Map<
      string,
      {
        seller: { id: string; fullName: string; username: string };
        totalSalesCount: number;
        totalUsd: number;
        totalBs: number;
        clientsServed: Array<{ id: string; name: string; taxId: string }>;
        sales: typeof sales;
      }
    >();

    for (const sale of sales) {
      let bucket = grouped.get(sale.sellerId);
      if (!bucket) {
        bucket = {
          seller: sale.seller,
          totalSalesCount: 0,
          totalUsd: 0,
          totalBs: 0,
          clientsServed: [],
          sales: [],
        };
        grouped.set(sale.sellerId, bucket);
      }

      bucket.totalSalesCount += 1;
      bucket.totalUsd = roundMoney(bucket.totalUsd + Number(sale.totalUsd));
      bucket.totalBs = roundMoney(bucket.totalBs + Number(sale.totalBs ?? 0));
      bucket.sales.push(sale);

      if (!bucket.clientsServed.some((c) => c.id === sale.client.id)) {
        bucket.clientsServed.push(sale.client);
      }
    }

    return {
      date: start.toISOString().slice(0, 10),
      sellers: Array.from(grouped.values()),
    };
  }

  async approveOrRejectSale(
    saleId: string,
    input: ApproveSaleInput,
    actor: AuthenticatedUser
  ) {
    if (input.decision === 'REJECT') {
      const existing = await this.prisma.sale.findUnique({
        where: { id: saleId },
        include: { client: { select: { name: true } } },
      });
      if (!existing) {
        throw new NotFoundError('Sale not found', 'sale_not_found');
      }
      if (existing.status !== 'PENDIENTE_APROBACION') {
        throw new ConflictError(
          `Cannot reject sale in status ${existing.status}`,
          'invalid_sale_state'
        );
      }

      const rejected = await this.prisma.sale.update({
        where: { id: saleId },
        data: {
          status: 'RECHAZADA',
          approvedBy: actor.id,
          approvedAt: new Date(),
        },
      });

      if (this.paymentAlerts) {
        await this.paymentAlerts.resolveForSale(this.prisma, saleId, 'CANCELADA');
      }

      await this.notifySaleDecision(this.prisma, existing, actor, {
        type: 'SALE_REJECTED',
        title: `Venta ${existing.saleCode} rechazada`,
        message: `${actor.fullName} rechazó la venta ${existing.saleCode} de ${existing.client.name}.`,
      });

      return rejected;
    }

    const invoiceType: InvoiceType = input.invoiceType ?? 'NOTA_COMUN';
    const rate = await this.exchangeRates.getTodayRate();
    const now = new Date();
    const invoiceCode = generateInvoiceCode(invoiceType, now);

    return this.prisma.$transaction(async (tx) => {
      const lockedSales = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status::text FROM sales WHERE id = ${saleId}::uuid FOR UPDATE
      `;
      const lockedSale = lockedSales[0];
      if (!lockedSale) {
        throw new NotFoundError('Sale not found', 'sale_not_found');
      }
      if (lockedSale.status !== 'PENDIENTE_APROBACION') {
        throw new ConflictError(
          `Cannot approve sale in status ${lockedSale.status}`,
          'invalid_sale_state'
        );
      }

      const pendingEditRequest = await tx.editRequest.findFirst({
        where: { saleId, status: 'PENDIENTE' },
      });
      if (pendingEditRequest) {
        throw new ConflictError(
          'Sale is locked for billing while an edit request is pending review',
          'sale_has_pending_edit_request'
        );
      }

      const sale = await tx.sale.findUniqueOrThrow({
        where: { id: saleId },
        include: {
          client: true,
          seller: { select: { id: true, fullName: true } },
          items: {
            include: { product: { select: { id: true, sku: true, name: true } } },
            orderBy: { productId: 'asc' },
          },
        },
      });

      const movementType =
        sale.saleType === 'ADICIONAL' ? 'ADICIONAL_APROBADO' : 'VENTA_APROBADA';

      for (const item of sale.items) {
        await applyAtomicStockMovement(tx, this.notifications, {
          productId: item.productId,
          quantityDelta: -Number(item.quantity),
          movementType,
          referenceSaleId: sale.id,
          createdBy: actor.id,
          notes: `Descuento por aprobación de ${sale.saleCode} (${invoiceCode})`,
        });
      }

      const bsTotals = calculateBsTotalsFromItems(
        sale.items.map((item) => ({
          subtotalUsd: Number(item.subtotalUsd),
          taxRate: 0,
        })),
        rate.usdToBs
      );

      const dueDate = calculateDueDate(now, sale.creditDays);
      const nextStatus: SaleStatus =
        invoiceType === 'NOTA_FISCAL' ? 'APROBADA_NOTA_FISCAL' : 'APROBADA_NOTA_COMUN';
      const nextPaymentStatus = sale.paymentProofUrl
        ? 'PAGADA'
        : sale.creditDays > 0
          ? 'PENDIENTE_PAGO'
          : 'PAGADA';

      const pdfBuffer = await this.pdfService.generateNotaComunPdf({
        invoiceCode,
        invoiceType,
        saleCode: sale.saleCode,
        issuedAt: now,
        clientName: sale.client.name,
        clientTaxId: sale.client.taxId,
        clientPhone: sale.client.phone,
        clientAddress: sale.client.address,
        sellerName: sale.seller.fullName,
        creditCondition: sale.creditCondition,
        creditDays: sale.creditDays,
        dueDate,
        exchangeRateBs: bsTotals.exchangeRateBs,
        exchangeRateSource: rate.sourceApi,
        subtotalUsd: Number(sale.subtotalUsd),
        taxUsd: Number(sale.taxUsd),
        totalUsd: Number(sale.totalUsd),
        subtotalBs: bsTotals.subtotalBs,
        taxBs: bsTotals.taxBs,
        totalBs: bsTotals.totalBs,
        items: sale.items.map((item) => ({
          sku: item.product.sku,
          productName: item.product.name,
          quantity: Number(item.quantity),
          unitPriceUsd: Number(item.unitPriceUsd),
          taxRate: Number(item.taxRate),
          subtotalUsd: Number(item.subtotalUsd),
          totalUsd: Number(item.totalUsd),
        })),
      });

      const storedPdf = await this.storage.uploadBuffer(
        'invoices',
        `${invoiceCode}.pdf`,
        pdfBuffer,
        'application/pdf'
      );

      const updatedSale = await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: nextStatus,
          exchangeRateBs: bsTotals.exchangeRateBs,
          subtotalBs: bsTotals.subtotalBs,
          taxBs: bsTotals.taxBs,
          totalBs: bsTotals.totalBs,
          approvedBy: actor.id,
          approvedAt: now,
          deliveredAt: now,
          dueDate,
          paymentStatus: nextPaymentStatus,
        },
      });

      const invoice = await tx.invoice.create({
        data: {
          saleId: sale.id,
          invoiceCode,
          invoiceType,
          exchangeRateBs: bsTotals.exchangeRateBs,
          exchangeRateSource: rate.sourceApi,
          subtotalBs: bsTotals.subtotalBs,
          taxBs: bsTotals.taxBs,
          totalBs: bsTotals.totalBs,
          creditCondition: sale.creditCondition,
          pdfUrl: storedPdf.url,
          pdfData: pdfBuffer,
          issuedBy: actor.id,
          issuedAt: now,
          creditDays: sale.creditDays,
          dueDate,
        },
      });

      if (nextPaymentStatus === 'PAGADA' && this.paymentAlerts) {
        await this.paymentAlerts.resolveForSale(tx, sale.id, 'PAGADA');
      }

      await this.notifySaleDecision(tx, sale, actor, {
        type: 'SALE_APPROVED',
        title: `Venta ${sale.saleCode} confirmada`,
        message: `${actor.fullName} confirmó la venta ${sale.saleCode} de ${sale.client.name} (${invoiceCode}).`,
      });

      return { sale: updatedSale, invoice };
    });
  }

  async confirmDelivery(saleId: string, actor: AuthenticatedUser, deliveredAt: Date = new Date()) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
      include: { client: { select: { name: true } } },
    });
    if (!sale) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (actor.role === 'VENDEDOR' && sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only confirm delivery for your own sales', 'forbidden');
    }

    if (sale.status !== 'APROBADA_NOTA_COMUN' && sale.status !== 'APROBADA_NOTA_FISCAL') {
      throw new ConflictError(
        'Delivery can only be confirmed for approved sales',
        'invalid_sale_state'
      );
    }

    const updated = await this.prisma.sale.update({
      where: { id: saleId },
      data: { deliveredAt },
      select: {
        id: true,
        saleCode: true,
        status: true,
        approvedAt: true,
        deliveredAt: true,
      },
    });

    await this.notifySaleDecision(this.prisma, sale, actor, {
      type: 'DELIVERY_CONFIRMED',
      title: `Entrega de ${sale.saleCode} confirmada`,
      message: `${actor.fullName} confirmó la entrega de la venta ${sale.saleCode} a ${sale.client.name}.`,
    });

    return updated;
  }

  /**
   * Avisa a Contabilidad y Superadmin y al vendedor dueño de la venta. Quien ejecutó la acción no
   * recibe su propio aviso (un vendedor que confirma su entrega no se avisa a sí mismo).
   */
  private async notifySaleDecision(
    db: Parameters<NotificationsService['notifyRoles']>[0],
    sale: { id: string; sellerId: string },
    actor: AuthenticatedUser,
    payload: {
      type: 'SALE_APPROVED' | 'SALE_REJECTED' | 'DELIVERY_CONFIRMED';
      title: string;
      message: string;
    }
  ) {
    const notice = { ...payload, referenceId: sale.id };
    await this.notifications.notifyRoles(db, ['CONTABILIDAD', 'SUPERADMIN'], notice, {
      excludeUserIds: [actor.id],
    });
    if (sale.sellerId !== actor.id) {
      await this.notifications.notifyUser(db, sale.sellerId, notice);
    }
  }

  async markOverdueCreditSales(referenceDate: Date = new Date()): Promise<number> {
    const todayUtc = toUtcDateOnly(referenceDate);
    const result = await this.prisma.sale.updateMany({
      where: {
        paymentStatus: 'PENDIENTE_PAGO',
        creditDays: { gt: 0 },
        dueDate: { lt: todayUtc },
      },
      data: {
        paymentStatus: 'VENCIDA',
      },
    });
    return result.count;
  }

  async getInvoicePdf(invoiceId: string, actor: AuthenticatedUser) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        sale: { select: { sellerId: true } },
      },
    });

    if (!invoice) {
      throw new NotFoundError('Invoice not found', 'invoice_not_found');
    }

    if (actor.role === 'VENDEDOR' && invoice.sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only download invoices for your own sales', 'forbidden');
    }

    const buffer = invoice.pdfData
      ? Buffer.from(invoice.pdfData)
      : await this.storage.getBuffer(`invoices/${invoice.invoiceCode}.pdf`);
    return {
      filename: `${invoice.invoiceCode}.pdf`,
      buffer,
    };
  }
}
