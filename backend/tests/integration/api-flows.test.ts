import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import type { MailerService } from '../../src/infrastructure/mailer.service';
import { LocalStorageService } from '../../src/infrastructure/storage.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

describe('CRM Panificadora Santa Cruz — Full API Flows', () => {
  let tempStorageDir: string;
  let prisma: ReturnType<typeof createInMemoryPrisma>;
  let mailerMock: MailerService;
  let app: ReturnType<typeof createApp>;

  let superadminId: string;
  let contabilidadId: string;
  let vendedor1Id: string;
  let vendedor2Id: string;

  let superadminToken: string;
  let contabilidadToken: string;
  let vendedor1Token: string;
  let vendedor2Token: string;

  beforeAll(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'crm-panificadora-test-'));
    prisma = createInMemoryPrisma();
    mailerMock = {
      sendSupportEmail: vi.fn().mockResolvedValue(true),
      sendPasswordResetEmail: vi.fn().mockResolvedValue(true),
    };

    const storageService = new LocalStorageService(tempStorageDir, 'http://localhost:3001');

    app = createApp({
      prisma,
      storageService,
      mailerService: mailerMock,
      exchangeRateFetcher: vi.fn().mockResolvedValue({
        rate: 52.5,
        source: 'BCV_TEST_FEED',
      }),
    });

    const passwordHash = await bcrypt.hash('TestPass123!', 6);

    const sa = await prisma.user.create({
      data: {
        username: 'admin',
        email: 'admin@panificadora.test',
        passwordHash,
        fullName: 'Super Admin',
        role: 'SUPERADMIN',
      },
    });
    const conta = await prisma.user.create({
      data: {
        username: 'conta',
        email: 'conta@panificadora.test',
        passwordHash,
        fullName: 'Contabilidad Principal',
        role: 'CONTABILIDAD',
      },
    });
    const v1 = await prisma.user.create({
      data: {
        username: 'vendedor1',
        email: 'vendedor1@panificadora.test',
        passwordHash,
        fullName: 'Vendedor Uno',
        role: 'VENDEDOR',
      },
    });
    const v2 = await prisma.user.create({
      data: {
        username: 'vendedor2',
        email: 'vendedor2@panificadora.test',
        passwordHash,
        fullName: 'Vendedor Dos',
        role: 'VENDEDOR',
      },
    });

    superadminId = sa.id;
    contabilidadId = conta.id;
    vendedor1Id = v1.id;
    vendedor2Id = v2.id;
  });

  afterAll(async () => {
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  const hasNotice = async (token: string, type: string, referenceId: string) => {
    const res = await request(app).get('/api/notifications?per_page=100').set('Authorization', `Bearer ${token}`).expect(200);
    return res.body.data.some((n: any) => n.type === type && n.referenceId === referenceId);
  };

  it('authenticates with email or username, rotates refresh tokens, and supports logout', async () => {
    // Login with username
    const saLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'admin', password: 'TestPass123!' })
      .expect(200);
    superadminToken = saLogin.body.data.accessToken;
    expect(saLogin.body.data.user.role).toBe('SUPERADMIN');

    // Login with email and test refresh token rotation
    const contaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'conta@panificadora.test', password: 'TestPass123!' })
      .expect(200);
    const oldRefresh = contaLogin.body.data.refreshToken;

    const rotated = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: oldRefresh })
      .expect(200);
    contabilidadToken = rotated.body.data.accessToken;
    expect(rotated.body.data.refreshToken).not.toBe(oldRefresh);

    // Dentro de la ventana de gracia una petición simultánea es válida; pasada, reutilizarlo debe fallar
    await prisma.refreshToken.updateMany({
      where: { rotatedAt: { not: null } },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: oldRefresh })
      .expect(401);

    // Vendedor logins
    const v1Login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vendedor1', password: 'TestPass123!' })
      .expect(200);
    vendedor1Token = v1Login.body.data.accessToken;

    const v2Login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vendedor2', password: 'TestPass123!' })
      .expect(200);
    vendedor2Token = v2Login.body.data.accessToken;

    // Logout & verify /me still works with active access token, but refresh token is revoked
    await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${v2Login.body.data.accessToken}`)
      .send({ refreshToken: v2Login.body.data.refreshToken })
      .expect(204);

    await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: v2Login.body.data.refreshToken })
      .expect(401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(meRes.body.data.id).toBe(vendedor1Id);
  });

  it('enforces RBAC, parametrizable credit levels, client notifications, and seller isolation', async () => {
    // Vendedor cannot create credit levels
    await request(app)
      .post('/api/credit-levels')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({ code: 'NIVEL_1', name: 'Nivel 1', creditDays: 7 })
      .expect(403);

    // Superadmin creates credit levels
    const levelRes = await request(app)
      .post('/api/credit-levels')
      .set('Authorization', `Bearer ${superadminToken}`)
      .send({ code: 'NIVEL_1', name: 'Crédito 7 Días', creditDays: 7 })
      .expect(201);
    const creditLevelId = levelRes.body.data.id;

    // Vendedor 1 registers a client WITHOUT credit level -> allowed + notifies Contabilidad & Superadmin
    const noCreditClientRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        name: 'Abasto La Esquina',
        taxId: 'J-12345678-9',
        phone: '0414-1234567',
        address: 'Av. Bolívar, Santa Cruz',
      })
      .expect(201);
    expect(noCreditClientRes.body.data.hasCreditLevel).toBe(false);

    const contaNotifsAfterCreate = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(
      contaNotifsAfterCreate.body.data.some((n: any) => n.type === 'CLIENT_NO_CREDIT')
    ).toBe(true);

    // Vendedor 1 updates client to assign credit level -> notifies Contabilidad & Superadmin
    const updatedClientRes = await request(app)
      .patch(`/api/clients/${noCreditClientRes.body.data.id}`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({ creditLevelId })
      .expect(200);
    expect(updatedClientRes.body.data.hasCreditLevel).toBe(true);

    const saNotifsAfterUpdate = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${superadminToken}`)
      .expect(200);
    expect(
      saNotifsAfterUpdate.body.data.some((n: any) => n.type === 'CLIENT_CREDIT_UPDATED')
    ).toBe(true);

    // Vendedor 2 cannot view Vendedor 1's clients or edit Vendedor 1's client
    await request(app)
      .get(`/api/sellers/${vendedor1Id}/clients`)
      .set('Authorization', `Bearer ${vendedor2Token}`)
      .expect(403);

    await request(app)
      .patch(`/api/clients/${noCreditClientRes.body.data.id}`)
      .set('Authorization', `Bearer ${vendedor2Token}`)
      .send({ name: 'Hijacked Name' })
      .expect(403);

    // Vendedor 1 can view own clients
    const ownClients = await request(app)
      .get(`/api/sellers/${vendedor1Id}/clients`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(ownClients.body.data).toHaveLength(1);

    // Contabilidad can list all sellers (even those with zero activity)
    const sellersList = await request(app)
      .get('/api/sellers')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(sellersList.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('handles full sales, adicionales, atomic stock deduction, exchange rate freezing, PDF, and edit requests', async () => {
    // Superadmin creates two products (one taxed 16%, one exempt 0%)
    const p1Res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${superadminToken}`)
      .send({
        sku: 'PAN-CAN-01',
        name: 'Pan Canilla',
        unitPriceUsd: 1.5,
        taxRate: 16,
        currentStock: 20,
        minStockAlert: 10,
      })
      .expect(201);
    const product1Id = p1Res.body.data.id;

    const p2Res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${superadminToken}`)
      .send({
        sku: 'PAN-MOL-02',
        name: 'Pan de Molde',
        unitPriceUsd: 3.0,
        taxRate: 0,
        currentStock: 10,
        minStockAlert: 5,
      })
      .expect(201);
    const product2Id = p2Res.body.data.id;

    // Restock product 1 (+5)
    await request(app)
      .post('/api/inventory/load')
      .set('Authorization', `Bearer ${superadminToken}`)
      .send({ productId: product1Id, quantityDelta: 5, notes: 'Horneado mañana' })
      .expect(200);

    // Create cash client (no credit level -> CONTADO) for Vendedor 1
    const cashClientRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        name: 'Kiosco Central',
        taxId: 'V-19888777',
        phone: '0412-5550000',
        address: 'Calle Comercio',
      })
      .expect(201);
    const cashClientId = cashClientRes.body.data.id;

    // Cash sale by vendedor without proof must be rejected (422)
    await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        clientId: cashClientId,
        saleType: 'REGULAR',
        items: [{ productId: product1Id, quantity: 4 }],
      })
      .expect(422);

    // Create REGULAR cash sale with proof URL
    const saleRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        clientId: cashClientId,
        saleType: 'REGULAR',
        paymentProofUrl: 'https://storage.local/proofs/pago-movil-1.png',
        items: [
          { productId: product1Id, quantity: 10 },
          { productId: product2Id, quantity: 2 },
        ],
      })
      .expect(201);
    const saleId = saleRes.body.data.id;
    expect(saleRes.body.data.subtotalUsd).toBe(21); // 10*1.5 + 2*3.0 = 15 + 6 = 21
    expect(saleRes.body.data.taxUsd).toBe(0); // sin IVA
    expect(saleRes.body.data.totalUsd).toBe(21);

    // Contabilidad y Superadmin reciben el aviso de venta por aprobar; el vendedor no.
    for (const token of [contabilidadToken, superadminToken]) {
      const notifs = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(
        notifs.body.data.some((n: any) => n.type === 'SALE_PENDING' && n.referenceId === saleId)
      ).toBe(true);
    }
    const sellerNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(sellerNotifs.body.data.some((n: any) => n.type === 'SALE_PENDING')).toBe(false);

    // Vendedor requests edit -> sale stays PENDIENTE_APROBACION (locked for billing AND seller cannot edit until approved)
    const editReqRes = await request(app)
      .post(`/api/sales/${saleId}/edit-request`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({ reason: 'Cliente pidió 12 canillas en vez de 10' })
      .expect(201);
    const editReqId = editReqRes.body.data.id;

    // Seller cannot edit before decision
    await request(app)
      .patch(`/api/sales/${saleId}`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({ items: [{ productId: product1Id, quantity: 16 }] })
      .expect(409);

    // Contabilidad cannot approve sale while edit request is PENDIENTE
    await request(app)
      .post(`/api/sales/${saleId}/approve`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .send({ decision: 'APPROVE', invoiceType: 'NOTA_COMUN' })
      .expect(409);

    // Contabilidad approves edit request -> Vendedor edits sale and resubmits
    await request(app)
      .patch(`/api/edit-requests/${editReqId}/decision`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .send({ decision: 'APROBADA' })
      .expect(200);

    const editedSaleRes = await request(app)
      .patch(`/api/sales/${saleId}`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        items: [
          { productId: product1Id, quantity: 16 },
          { productId: product2Id, quantity: 2 },
        ],
      })
      .expect(200);
    expect(editedSaleRes.body.data.status).toBe('PENDIENTE_APROBACION');
    expect(editedSaleRes.body.data.totalUsd).toBe(30); // 24 + 6, sin IVA

    // Contabilidad checks daily-by-seller
    const dailyRes = await request(app)
      .get('/api/sales/daily-by-seller')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(dailyRes.body.data.sellers).toHaveLength(1);

    // Contabilidad approves sale as NOTA_COMUN -> freezes 52.5 Bs/USD, deducts stock (25 - 16 = 9 <= minStockAlert 10 -> LOW_STOCK), generates PDF
    const approveRes = await request(app)
      .post(`/api/sales/${saleId}/approve`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .send({ decision: 'APPROVE', invoiceType: 'NOTA_COMUN' })
      .expect(200);

    expect(approveRes.body.data.sale.status).toBe('APROBADA_NOTA_COMUN');
    expect(approveRes.body.data.sale.exchangeRateBs).toBe(52.5);
    expect(approveRes.body.data.invoice.invoiceType).toBe('NOTA_COMUN');
    const invoiceId = approveRes.body.data.invoice.id;

    // Venta confirmada: la ven el vendedor dueño y el Superadmin; quien aprobó (Contabilidad) no se avisa a sí mismo.
    expect(await hasNotice(vendedor1Token, 'SALE_APPROVED', saleId)).toBe(true);
    expect(await hasNotice(superadminToken, 'SALE_APPROVED', saleId)).toBe(true);
    expect(await hasNotice(contabilidadToken, 'SALE_APPROVED', saleId)).toBe(false);

    // Verify PDF binary is also stored in the database
    const savedInvoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    expect(savedInvoice?.pdfData).toBeTruthy();
    expect(Buffer.from(savedInvoice!.pdfData!).subarray(0, 4).toString()).toBe('%PDF');

    // Download generated Nota Común PDF
    const pdfRes = await request(app)
      .get(`/api/invoices/${invoiceId}/pdf`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.subarray(0, 4).toString()).toBe('%PDF');

    // Verify realtime stock & Kardex movements
    const realtimeRes = await request(app)
      .get('/api/inventory/realtime')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    const p1Realtime = realtimeRes.body.data.find((p: any) => p.id === product1Id);
    expect(p1Realtime.currentStock).toBe(9);
    expect(p1Realtime.isLowStock).toBe(true);

    const movementsRes = await request(app)
      .get('/api/inventory/movements')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(
      movementsRes.body.data.some((m: any) => m.movementType === 'VENTA_APROBADA')
    ).toBe(true);
  });

  it('enforces 5-day return window, atomic replacement stock deduction, DEVOLUCION tag, and accounting review', async () => {
    // Get credit client created in test 2 (belongs to vendedor1)
    const sellerClients = await request(app)
      .get(`/api/sellers/${vendedor1Id}/clients`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    const creditClient = sellerClients.body.data.find((c: any) => c.hasCreditLevel);
    expect(creditClient).toBeDefined();
    const creditClientId = creditClient.id;

    // Create a product with stock 50
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${superadminToken}`)
      .send({
        sku: 'PAN-FRA-99',
        name: 'Pan Francés',
        unitPriceUsd: 2.0,
        taxRate: 16,
        currentStock: 50,
        minStockAlert: 10,
      })
      .expect(201);
    const prodId = prodRes.body.data.id;

    // Credit client can create an ADICIONAL sale WITHOUT initial proof
    const adicSaleRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        clientId: creditClientId,
        saleType: 'ADICIONAL',
        items: [{ productId: prodId, quantity: 10 }],
      })
      .expect(201);
    const adicSaleId = adicSaleRes.body.data.id;
    expect(adicSaleRes.body.data.creditDays).toBe(7);
    expect(adicSaleRes.body.data.paymentStatus).toBe('PENDIENTE_PAGO');

    // Upload payment proof via multipart file upload
    const proofRes = await request(app)
      .post(`/api/sales/${adicSaleId}/proof`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .attach('file', Buffer.from('fake-png-content'), {
        filename: 'comprobante.png',
        contentType: 'image/png',
      })
      .expect(200);
    expect(proofRes.body.data.paymentStatus).toBe('PAGADA');
    expect(proofRes.body.data.paymentProofUrl).toContain('/api/storage/proofs/');

    // Approve as NOTA_FISCAL -> must still generate Nota Común PDF and record NOTA_FISCAL in DB
    const approveRes = await request(app)
      .post(`/api/sales/${adicSaleId}/approve`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .send({ decision: 'APPROVE', invoiceType: 'NOTA_FISCAL' })
      .expect(200);
    expect(approveRes.body.data.sale.status).toBe('APROBADA_NOTA_FISCAL');
    expect(approveRes.body.data.sale.dueDate).not.toBeNull();
    expect(approveRes.body.data.invoice.invoiceType).toBe('NOTA_FISCAL');
    expect(approveRes.body.data.invoice.pdfUrl).toContain('.pdf');

    const fiscalPdfRes = await request(app)
      .get(`/api/invoices/${approveRes.body.data.invoice.id}/pdf`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(fiscalPdfRes.headers['content-type']).toContain('application/pdf');
    expect(fiscalPdfRes.body.subarray(0, 4).toString()).toBe('%PDF');

    // Confirm delivery explicitly for 5-day return window
    await request(app)
      .post(`/api/sales/${adicSaleId}/deliver`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    // Entrega confirmada por el vendedor: avisa a Contabilidad y Superadmin, no al propio vendedor.
    expect(await hasNotice(contabilidadToken, 'DELIVERY_CONFIRMED', adicSaleId)).toBe(true);
    expect(await hasNotice(superadminToken, 'DELIVERY_CONFIRMED', adicSaleId)).toBe(true);
    expect(await hasNotice(vendedor1Token, 'DELIVERY_CONFIRMED', adicSaleId)).toBe(false);

    // Check eligible sales for return (within 5 days)
    const eligibleRes = await request(app)
      .get(`/api/clients/${creditClientId}/return-eligible-sales`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(eligibleRes.body.data.some((s: any) => s.id === adicSaleId)).toBe(true);

    // Attempting to return more than purchased (11 > 10) fails with 422
    await request(app)
      .post('/api/returns')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        saleId: adicSaleId,
        clientId: creditClientId,
        items: [{ productId: prodId, quantity: 11 }],
      })
      .expect(422);

    // Register valid return for 3 units -> deducts 3 fresh replacement units (40 -> 37)
    const returnRes = await request(app)
      .post('/api/returns')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        saleId: adicSaleId,
        clientId: creditClientId,
        notes: '3 bolsas devueltas por frescura',
        items: [{ productId: prodId, quantity: 3 }],
      })
      .expect(201);

    expect(returnRes.body.data.tag).toBe('DEVOLUCION');
    const returnId = returnRes.body.data.id;

    const realtimeAfterReturn = await request(app)
      .get('/api/inventory/realtime')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    const prodAfter = realtimeAfterReturn.body.data.find((p: any) => p.id === prodId);
    expect(prodAfter.currentStock).toBe(37);

    // Contabilidad marks return as reviewed
    const reviewRes = await request(app)
      .patch(`/api/returns/${returnId}/review`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(reviewRes.body.data.status).toBe('REVISADA_CONTABILIDAD');

    // Simulate expired sale (> 5 days ago) -> excluded from eligible list and blocked by POST /api/returns
    await prisma.sale.update({
      where: { id: adicSaleId },
      data: { deliveredAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) },
    });

    const eligibleAfterExpire = await request(app)
      .get(`/api/clients/${creditClientId}/return-eligible-sales`)
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(200);
    expect(eligibleAfterExpire.body.data.some((s: any) => s.id === adicSaleId)).toBe(false);

    const expiredReturnRes = await request(app)
      .post('/api/returns')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        saleId: adicSaleId,
        clientId: creditClientId,
        items: [{ productId: prodId, quantity: 1 }],
      })
      .expect(422);
    expect(expiredReturnRes.body.error.code).toBe('return_window_expired');
  });

  it('serves superadmin dashboard, dispatches support tickets, and preserves history on user soft delete', async () => {
    // Vendedor cannot access dashboard
    await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(403);

    // Vendedor cannot access payment-alerts config or pending list
    await request(app)
      .get('/api/payment-alerts/pending')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(403);

    // Contabilidad can edit payment-alerts threshold X and query pending list organized by days
    const cfgRes = await request(app)
      .patch('/api/payment-alerts/config')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .send({ daysThreshold: 4, morningHour: 6, eveningHour: 21 })
      .expect(200);
    expect(cfgRes.body.data.daysThreshold).toBe(4);

    const pendingAlertsRes = await request(app)
      .get('/api/payment-alerts/pending')
      .set('Authorization', `Bearer ${superadminToken}`)
      .expect(200);
    expect(pendingAlertsRes.body.meta.config.daysThreshold).toBe(4);

    await request(app)
      .post('/api/payment-alerts/check')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);

    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${superadminToken}`)
      .expect(200);
    expect(dashRes.body.data.todaySales.count).toBeGreaterThanOrEqual(2);
    expect(dashRes.body.data.lowStockAlerts.length).toBeGreaterThanOrEqual(1);

    // Contabilidad and Superadmin can access clients-summary; Vendedor is forbidden
    await request(app)
      .get('/api/dashboard/clients-summary')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(403);

    const clientsSummaryRes = await request(app)
      .get('/api/dashboard/clients-summary')
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(clientsSummaryRes.body.data.kpis.totalActiveClients).toBeGreaterThanOrEqual(2);
    expect(clientsSummaryRes.body.data.crossTab.rows).toHaveLength(4);

    // Submit support ticket
    const supportRes = await request(app)
      .post('/api/support')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .send({
        title: 'Problema cargando foto en ruta',
        message: 'La señal estaba lenta al adjuntar la captura del Pago Móvil.',
      })
      .expect(201);
    expect(supportRes.body.data.emailSent).toBe(true);
    expect(supportRes.body.data.metadata.user_id).toBe(vendedor1Id);
    expect(supportRes.body.data.metadata.target_email).toBe('gabriel.leal.n1@gmail.com');

    // Soft-delete vendedor1 -> immediately blocks their access token, while keeping their historical sales intact
    const delRes = await request(app)
      .delete(`/api/users/${vendedor1Id}`)
      .set('Authorization', `Bearer ${superadminToken}`)
      .expect(200);
    expect(delRes.body.data.isActive).toBe(false);
    expect(delRes.body.data.deletedAt).not.toBeNull();

    // Deactivated user's active JWT is rejected immediately
    await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${vendedor1Token}`)
      .expect(401);

    // Historical sales remain visible to Contabilidad & Superadmin
    const allSalesRes = await request(app)
      .get(`/api/sales?sellerId=${vendedor1Id}`)
      .set('Authorization', `Bearer ${contabilidadToken}`)
      .expect(200);
    expect(allSalesRes.body.data.length).toBeGreaterThanOrEqual(2);

    // Verify contabilidadId was used properly
    expect(contabilidadId).toBeTruthy();
    expect(superadminId).toBeTruthy();
  });
});
