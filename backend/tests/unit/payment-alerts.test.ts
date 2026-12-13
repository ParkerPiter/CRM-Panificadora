import { describe, expect, it, vi } from 'vitest';
import { PdfKitService } from '../../src/infrastructure/pdf.service';
import { LocalStorageService } from '../../src/infrastructure/storage.service';
import { ExchangeRateService } from '../../src/services/exchange-rate.service';
import { NotificationsService } from '../../src/services/notifications.service';
import { PaymentAlertsService } from '../../src/services/payment-alerts.service';
import { SalesService } from '../../src/services/sales.service';
import { SchedulerService } from '../../src/services/scheduler.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

describe('Editable Payment Alerts & Morning/Evening Scheduler', () => {
  it('tracks pending payment on order creation, alerts CONTABILIDAD & SUPERADMIN after X days, and organizes by pendingDays', async () => {
    const prisma = createInMemoryPrisma();
    const notifications = new NotificationsService(prisma);
    const paymentAlerts = new PaymentAlertsService(prisma, notifications);
    const exchangeRates = new ExchangeRateService(
      prisma,
      vi.fn().mockResolvedValue({ rate: 54.0, source: 'BCV' })
    );
    const salesService = new SalesService(
      prisma,
      exchangeRates,
      notifications,
      new PdfKitService(),
      new LocalStorageService('./storage', 'http://localhost:3001'),
      paymentAlerts
    );

    const admin = await prisma.user.create({
      data: {
        username: 'admin',
        email: 'admin@local',
        passwordHash: 'h',
        fullName: 'Admin',
        role: 'SUPERADMIN',
      },
    });
    const conta = await prisma.user.create({
      data: {
        username: 'conta',
        email: 'conta@local',
        passwordHash: 'h',
        fullName: 'Contabilidad',
        role: 'CONTABILIDAD',
      },
    });
    const seller = await prisma.user.create({
      data: {
        username: 'seller',
        email: 'seller@local',
        passwordHash: 'h',
        fullName: 'Vendedor',
        role: 'VENDEDOR',
      },
    });
    const creditLevel = await prisma.creditLevel.create({
      data: { code: 'CRED_7', name: '7 Días', creditDays: 7 },
    });
    const client = await prisma.client.create({
      data: {
        sellerId: seller.id,
        name: 'Panadería El Sol',
        taxId: 'J-111',
        phone: '0414',
        address: 'Dir',
        creditLevelId: creditLevel.id,
        hasCreditLevel: true,
      },
    });
    const product = await prisma.product.create({
      data: { sku: 'P1', name: 'Canilla', unitPriceUsd: 2, taxRate: 0, currentStock: 50 },
    });

    // Configure editable threshold X = 3 days, morning = 7h, evening = 19h
    const updatedCfg = await paymentAlerts.updateConfig(
      { daysThreshold: 3, morningHour: 7, eveningHour: 19 },
      conta.id
    );
    expect(updatedCfg.daysThreshold).toBe(3);

    // Create two unpaid orders
    const saleOld = await salesService.createSale(
      { clientId: client.id, saleType: 'REGULAR', items: [{ productId: product.id, quantity: 2 }] },
      { id: seller.id, username: seller.username, email: seller.email, fullName: seller.fullName, role: 'VENDEDOR' }
    );
    const saleRecent = await salesService.createSale(
      { clientId: client.id, saleType: 'REGULAR', items: [{ productId: product.id, quantity: 1 }] },
      { id: seller.id, username: seller.username, email: seller.email, fullName: seller.fullName, role: 'VENDEDOR' }
    );

    // Backdate records: saleOld = 5 days ago, saleRecent = 1 day ago
    const now = new Date(2026, 11, 9, 7, 30, 0); // 7:30 AM local (morning window)
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);

    const allPending = await prisma.paymentPendingRecord.findMany();
    for (const rec of allPending) {
      await prisma.paymentPendingRecord.update({
        where: { id: rec.id },
        data: { generatedAt: rec.saleId === saleOld.id ? fiveDaysAgo : oneDayAgo },
      });
    }

    // Run scheduler in morning window -> should trigger alert for saleOld (>= 3 days) only
    const scheduler = new SchedulerService(exchangeRates, salesService, paymentAlerts);
    const morningRun = await scheduler.runCycle(now);
    expect(morningRun.paymentAlertsTriggered).toBe(1);

    // Verify CONTABILIDAD and SUPERADMIN received PAYMENT_OVERDUE, VENDEDOR did not
    const contaNotifs = await notifications.listForUser(conta.id, 0, 10);
    const adminNotifs = await notifications.listForUser(admin.id, 0, 10);
    const sellerNotifs = await notifications.listForUser(seller.id, 0, 10);

    expect(contaNotifs.items.some((n) => n.type === 'PAYMENT_OVERDUE')).toBe(true);
    expect(adminNotifs.items.some((n) => n.type === 'PAYMENT_OVERDUE')).toBe(true);
    expect(sellerNotifs.items.some((n) => n.type === 'PAYMENT_OVERDUE')).toBe(false);

    // Evening window on same day runs cleanly without duplicate notification for same record
    const eveningNow = new Date(2026, 11, 9, 19, 15, 0);
    const eveningRun = await scheduler.runCycle(eveningNow);
    expect(eveningRun.paymentAlertsTriggered).toBe(0);

    // List pending organized by pendingDays descending (5 days first, then 1 day)
    const organized = await paymentAlerts.listPendingOrganized({
      skip: 0,
      take: 10,
      sort: 'desc',
      referenceNow: now,
    });
    expect(organized.items).toHaveLength(2);
    expect(organized.items[0]?.saleId).toBe(saleOld.id);
    expect(organized.items[0]?.pendingDays).toBe(5);
    expect(organized.items[0]?.exceedsThreshold).toBe(true);
    expect(organized.items[1]?.saleId).toBe(saleRecent.id);
    expect(organized.items[1]?.pendingDays).toBe(1);
    expect(organized.items[1]?.exceedsThreshold).toBe(false);

    // Uploading payment proof resolves saleOld pending record
    await salesService.uploadPaymentProof(
      saleOld.id,
      { paymentProofUrl: 'https://storage.local/proofs/p1.png' },
      { id: seller.id, username: seller.username, email: seller.email, fullName: seller.fullName, role: 'VENDEDOR' }
    );

    const afterProof = await paymentAlerts.listPendingOrganized({
      skip: 0,
      take: 10,
      referenceNow: now,
    });
    expect(afterProof.items).toHaveLength(1);
    expect(afterProof.items[0]?.saleId).toBe(saleRecent.id);
  });
});
