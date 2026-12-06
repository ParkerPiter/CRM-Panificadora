import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import {
  CloudinaryStorageService,
  S3StorageService,
} from '../../src/infrastructure/storage.service';
import { ExchangeRateService } from '../../src/services/exchange-rate.service';
import { NotificationsService } from '../../src/services/notifications.service';
import { SalesService } from '../../src/services/sales.service';
import { SchedulerService } from '../../src/services/scheduler.service';
import { PdfKitService } from '../../src/infrastructure/pdf.service';
import { LocalStorageService } from '../../src/infrastructure/storage.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

describe('Cloud Storage Providers (S3/R2 & Cloudinary)', () => {
  it('uploads and retrieves files via S3StorageService using S3Client', async () => {
    const realS3Client = new S3Client({
      region: 'us-east-1',
      credentials: { accessKeyId: 'test-key', secretAccessKey: 'test-secret' },
    });
    const sendMock = vi.spyOn(realS3Client, 'send').mockResolvedValue({
      Body: {
        transformToByteArray: async () => new Uint8Array(Buffer.from('pdf-bytes')),
      },
    } as never);

    const s3 = new S3StorageService(realS3Client, 'test-bucket');
    const uploaded = await s3.uploadBuffer(
      'invoices',
      'NC-2026-001.pdf',
      Buffer.from('pdf-bytes'),
      'application/pdf'
    );

    expect(uploaded.key).toBe('invoices/NC-2026-001.pdf');
    expect(uploaded.url).toContain('test-bucket');
    expect(sendMock).toHaveBeenCalledTimes(1);

    const downloaded = await s3.getBuffer('invoices/NC-2026-001.pdf');
    expect(downloaded.toString()).toBe('pdf-bytes');
  });

  it('uploads and builds asset URLs via CloudinaryStorageService', async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/proof.png',
      }),
      arrayBuffer: async () => Buffer.from('img-bytes').buffer,
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const cloudinary = new CloudinaryStorageService({
        cloudName: 'demo',
        apiKey: 'api-key',
        apiSecret: 'api-secret',
      });

      const uploaded = await cloudinary.uploadBuffer(
        'proofs',
        'proof.png',
        Buffer.from('img-bytes'),
        'image/png'
      );

      expect(uploaded.key).toBe('proofs/proof.png');
      expect(uploaded.url).toBe('https://res.cloudinary.com/demo/image/upload/v1/proof.png');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const accessUrl = await cloudinary.getAccessUrl('invoices/NC-1.pdf');
      expect(accessUrl).toBe(
        'https://res.cloudinary.com/demo/raw/upload/crm-panificadora/invoices/NC-1.pdf'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('SchedulerService (Daily Exchange Rate & Overdue Credit Sales)', () => {
  it('fetches today rate and marks expired credit sales as VENCIDA', async () => {
    const prisma = createInMemoryPrisma();
    const exchangeRates = new ExchangeRateService(
      prisma,
      vi.fn().mockResolvedValue({ rate: 54.0, source: 'BCV_CRON' })
    );
    const notifications = new NotificationsService(prisma);
    const salesService = new SalesService(
      prisma,
      exchangeRates,
      notifications,
      new PdfKitService(),
      new LocalStorageService('./storage', 'http://localhost:3001')
    );

    const seller = await prisma.user.create({
      data: {
        username: 's1',
        email: 's1@local',
        passwordHash: 'hash',
        fullName: 'Seller 1',
        role: 'VENDEDOR',
      },
    });
    const client = await prisma.client.create({
      data: {
        sellerId: seller.id,
        name: 'Client 1',
        taxId: 'J-1',
        phone: '0414',
        address: 'Dir',
      },
    });

    const overdueSale = await prisma.sale.create({
      data: {
        saleCode: 'VTA-OVERDUE-1',
        sellerId: seller.id,
        clientId: client.id,
        saleType: 'REGULAR',
        creditCondition: 'NIVEL_1',
        creditDays: 7,
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        paymentStatus: 'PENDIENTE_PAGO',
        subtotalUsd: 10,
        taxUsd: 0,
        totalUsd: 10,
      },
    });

    const scheduler = new SchedulerService(exchangeRates, salesService);
    const result = await scheduler.runCycle(new Date('2026-12-06T12:00:00.000Z'));

    expect(result.exchangeRateBs).toBe(54.0);
    expect(result.overdueUpdatedCount).toBe(1);

    const updated = await prisma.sale.findUnique({ where: { id: overdueSale.id } });
    expect(updated?.paymentStatus).toBe('VENCIDA');
  });
});
