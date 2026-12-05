import { describe, expect, it } from 'vitest';
import {
  formatDdMmYyyy,
  formatVeNumber,
  PdfKitService,
} from '../../src/infrastructure/pdf.service';

describe('Nota de Despacho PDF Service', () => {
  it('formats numbers in Venezuelan locale and dates in DD/MM/YYYY', () => {
    expect(formatVeNumber(86509.14)).toBe('86.509,14');
    expect(formatVeNumber(7)).toBe('7,00');
    expect(formatVeNumber(0)).toBe('0,00');
    expect(formatDdMmYyyy(new Date('2026-11-21T12:00:00.000Z'))).toBe('21/11/2026');
  });

  it('generates a valid Nota de Despacho PDF buffer with all required fields', async () => {
    const pdfService = new PdfKitService();

    const buffer = await pdfService.generateNotaComunPdf({
      invoiceCode: 'B000-3640',
      invoiceType: 'NOTA_COMUN',
      saleCode: 'VTA-20261121-000001',
      issuedAt: new Date('2026-11-21T12:00:00.000Z'),
      clientName: 'HORTICARNES EL MARQUEZ, C.A',
      clientTaxId: 'J-500441932',
      clientPhone: '0412-0000000',
      clientAddress: 'AV JACINTO LARA CON AV PUMARROSA CC SHANGAI NIVEL 1 LOCAL PB-41 URB SANTA FE',
      sellerName: 'LESWI SANCHEZ',
      creditCondition: 'NIVEL_1',
      creditDays: 3,
      dueDate: new Date('2026-11-24T00:00:00.000Z'),
      exchangeRateBs: 919.8195,
      exchangeRateSource: 'BCV',
      subtotalUsd: 94.05,
      taxUsd: 0,
      totalUsd: 94.05,
      subtotalBs: 86509.14,
      taxBs: 0,
      totalBs: 86509.14,
      items: [
        {
          sku: 'P001',
          productName: 'CATALINA X 10 UND.',
          quantity: 7,
          unitPriceUsd: 1.9,
          taxRate: 0,
          subtotalUsd: 13.3,
          totalUsd: 13.3,
        },
        {
          sku: 'P031',
          productName: 'PAN DE SANDWICH BLANCO',
          quantity: 15,
          unitPriceUsd: 2.35,
          taxRate: 0,
          subtotalUsd: 35.25,
          totalUsd: 35.25,
        },
      ],
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
