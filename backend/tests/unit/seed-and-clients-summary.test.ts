import { describe, expect, it, vi } from 'vitest';
import { SEED_CLIENTS, SEED_SELLERS } from '../../prisma/seed-clients.data';
import { DashboardService } from '../../src/services/dashboard.service';
import { ExchangeRateService } from '../../src/services/exchange-rate.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

describe('Real Excel Seed Data & Clients Summary Dashboard', () => {
  it('contains all 315 real clients with exact fiscal/nota counts and "0" defaults for missing values', () => {
    expect(SEED_SELLERS).toHaveLength(4);
    expect(SEED_CLIENTS).toHaveLength(315);

    const fiscalCount = SEED_CLIENTS.filter((c) => c.modality === 'NOTA_FISCAL').length;
    const notaCount = SEED_CLIENTS.filter((c) => c.modality === 'NOTA_COMUN').length;
    expect(fiscalCount).toBe(47);
    expect(notaCount).toBe(268);

    for (const c of SEED_CLIENTS) {
      expect(c.taxId.length).toBeGreaterThan(0);
      expect(c.phone.length).toBeGreaterThan(0);
    }
  });

  it('computes cross-tabulated Modality vs Payment Condition summary from sales/invoices', async () => {
    const prisma = createInMemoryPrisma();
    const exchangeRates = new ExchangeRateService(
      prisma,
      vi.fn().mockResolvedValue({ rate: 54.0, source: 'BCV' })
    );
    const dashboard = new DashboardService(prisma, exchangeRates);

    const seller = await prisma.user.create({
      data: {
        username: 'alberto.santaella',
        email: 'alberto@local',
        passwordHash: 'h',
        fullName: 'ALBERTO SANTAELLA',
        role: 'VENDEDOR',
      },
    });
    const contado = await prisma.creditLevel.create({
      data: { code: 'CONTADO', name: 'Contado / Pago Móvil', creditDays: 0 },
    });
    const cred15 = await prisma.creditLevel.create({
      data: { code: 'CREDITO_15D', name: 'Crédito 15 días', creditDays: 15 },
    });

    const cFiscal = await prisma.client.create({
      data: {
        sellerId: seller.id,
        name: 'FARMACIA A',
        taxId: 'J-1',
        phone: '0',
        address: '0',
        creditLevelId: cred15.id,
        hasCreditLevel: true,
      },
    });
    const cNota = await prisma.client.create({
      data: {
        sellerId: seller.id,
        name: 'ABASTO B',
        taxId: 'V-2',
        phone: '0',
        address: '0',
        creditLevelId: contado.id,
        hasCreditLevel: true,
      },
    });
    await prisma.client.create({
      data: {
        sellerId: seller.id,
        name: 'NUEVO C',
        taxId: '0',
        phone: '0',
        address: '0',
        creditLevelId: null,
        hasCreditLevel: false,
      },
    });

    const s1 = await prisma.sale.create({
      data: {
        saleCode: 'S1',
        sellerId: seller.id,
        clientId: cFiscal.id,
        saleType: 'REGULAR',
        status: 'APROBADA_NOTA_FISCAL',
        creditCondition: 'CREDITO_15D',
        subtotalUsd: 0,
        taxUsd: 0,
        totalUsd: 0,
      },
    });
    await prisma.invoice.create({
      data: {
        saleId: s1.id,
        invoiceCode: 'NF-1',
        invoiceType: 'NOTA_FISCAL',
        exchangeRateBs: 0,
        exchangeRateSource: 'SEED',
        subtotalBs: 0,
        taxBs: 0,
        totalBs: 0,
        creditCondition: 'CREDITO_15D',
        pdfUrl: 'seed://1',
        issuedBy: seller.id,
      },
    });

    const s2 = await prisma.sale.create({
      data: {
        saleCode: 'S2',
        sellerId: seller.id,
        clientId: cNota.id,
        saleType: 'REGULAR',
        status: 'APROBADA_NOTA_COMUN',
        creditCondition: 'CONTADO',
        subtotalUsd: 0,
        taxUsd: 0,
        totalUsd: 0,
      },
    });
    await prisma.invoice.create({
      data: {
        saleId: s2.id,
        invoiceCode: 'NC-2',
        invoiceType: 'NOTA_COMUN',
        exchangeRateBs: 0,
        exchangeRateSource: 'SEED',
        subtotalBs: 0,
        taxBs: 0,
        totalBs: 0,
        creditCondition: 'CONTADO',
        pdfUrl: 'seed://2',
        issuedBy: seller.id,
      },
    });

    const summary = await dashboard.getClientsSummary();

    expect(summary.kpis).toEqual({
      totalActiveClients: 3,
      soloFacturaFiscal: 1,
      soloNotaDespacho: 1,
      ambosDocumentos: 0,
      sinDefinir: 1,
    });

    const fiscalRow = summary.crossTab.rows.find((r) => r.modalidad === 'Factura Fiscal');
    expect(fiscalRow?.byPaymentCondition['Crédito 15 días']).toBe(1);
    expect(fiscalRow?.participationPct).toBe(33.3);
    expect(summary.crossTab.totalGeneral.totalClients).toBe(3);
    expect(summary.bySeller[0]?.sellerName).toBe('ALBERTO SANTAELLA');
  });
});
