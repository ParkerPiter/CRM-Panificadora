import { MovementType, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SEED_CLIENTS, SEED_SELLERS } from './seed-clients.data';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;
const SEED_HISTORICAL_DATE = new Date('2026-01-01T00:00:00.000Z');

async function main(): Promise<void> {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'Panificadora123!';
  const passwordHash = await bcrypt.hash(defaultPassword, SALT_ROUNDS);

  const superadmin = await prisma.user.upsert({
    where: { username: 'superadmin' },
    update: {},
    create: {
      username: 'superadmin',
      email: 'admin@panificadora-santacruz.local',
      passwordHash,
      fullName: 'Administrador General',
      role: UserRole.SUPERADMIN,
    },
  });

  await prisma.user.upsert({
    where: { username: 'contabilidad' },
    update: {},
    create: {
      username: 'contabilidad',
      email: 'contabilidad@panificadora-santacruz.local',
      passwordHash,
      fullName: 'Departamento Contabilidad',
      role: UserRole.CONTABILIDAD,
    },
  });

  const sellerMap = new Map<string, string>();
  for (const s of SEED_SELLERS) {
    const user = await prisma.user.upsert({
      where: { username: s.username },
      update: {},
      create: {
        username: s.username,
        email: s.email,
        passwordHash,
        fullName: s.fullName,
        role: UserRole.VENDEDOR,
      },
    });
    sellerMap.set(s.fullName, user.id);
  }

  const defaultCreditLevels = [
    {
      code: 'CONTADO',
      name: 'Contado / Pago Móvil',
      creditDays: 0,
      description: 'Pago inmediato contra entrega o pedido',
    },
    {
      code: 'CREDITO_7D',
      name: 'Crédito 7 días',
      creditDays: 7,
      description: 'Plazo de 7 días para pago',
    },
    {
      code: 'CREDITO_15D',
      name: 'Crédito 15 días',
      creditDays: 15,
      description: 'Plazo de 15 días para pago',
    },
    {
      code: 'CREDITO_30D',
      name: 'Crédito 30 días',
      creditDays: 30,
      description: 'Plazo de 30 días para pago',
    },
  ];

  const creditLevelMap = new Map<string, { id: string; creditDays: number }>();
  for (const level of defaultCreditLevels) {
    const saved = await prisma.creditLevel.upsert({
      where: { code: level.code },
      update: {},
      create: level,
    });
    creditLevelMap.set(saved.code, { id: saved.id, creditDays: saved.creditDays ?? 0 });
  }

  await prisma.paymentAlertConfig.upsert({
    where: { code: 'UNPAID_ORDER_ALERT' },
    update: {},
    create: {
      code: 'UNPAID_ORDER_ALERT',
      daysThreshold: 5,
      morningHour: 7,
      eveningHour: 20,
      isActive: true,
    },
  });

  const sampleProducts = [
    {
      sku: 'PAN-CAN-001',
      name: 'Pan Canilla Tradicional',
      description: 'Barra de pan canilla horneado del día',
      unitPriceUsd: 1.25,
      taxRate: 16.0,
      currentStock: 200,
      minStockAlert: 30,
    },
    {
      sku: 'PAN-FRA-002',
      name: 'Pan Francés (Bolsa x10)',
      description: 'Empaque de 10 unidades de pan francés',
      unitPriceUsd: 3.5,
      taxRate: 16.0,
      currentStock: 150,
      minStockAlert: 25,
    },
    {
      sku: 'PAN-HAM-003',
      name: 'Pan de Hamburguesa (Paq x12)',
      description: 'Paquete de 12 panes suaves para hamburguesa',
      unitPriceUsd: 4.2,
      taxRate: 16.0,
      currentStock: 100,
      minStockAlert: 20,
    },
    {
      sku: 'PAN-SAN-004',
      name: 'Pan de Sandwich Blanco Grande',
      description: 'Pan de molde tajado 600g',
      unitPriceUsd: 2.8,
      taxRate: 0.0,
      currentStock: 80,
      minStockAlert: 15,
    },
  ];

  for (const prod of sampleProducts) {
    const existing = await prisma.product.findUnique({ where: { sku: prod.sku } });
    if (!existing) {
      const created = await prisma.product.create({ data: prod });
      await prisma.inventoryMovement.create({
        data: {
          productId: created.id,
          movementType: MovementType.CARGA_INICIAL,
          quantityDelta: prod.currentStock,
          previousStock: 0,
          newStock: prod.currentStock,
          createdBy: superadmin.id,
          notes: 'Carga inicial de catálogo semilla',
        },
      });
    }
  }

  // Seed real directory of 315 clients and link their initial modality via Sale/Invoice
  for (let i = 0; i < SEED_CLIENTS.length; i += 1) {
    const row = SEED_CLIENTS[i]!;
    const saleCode = `SEED-INIT-${String(i + 1).padStart(4, '0')}`;
    const existingSale = await prisma.sale.findUnique({ where: { saleCode } });
    if (existingSale) {
      continue;
    }

    const sellerId = sellerMap.get(row.sellerName);
    const credit = creditLevelMap.get(row.creditCode);
    if (!sellerId || !credit) {
      continue;
    }

    const client = await prisma.client.create({
      data: {
        sellerId,
        name: row.name,
        taxId: row.taxId || '0',
        phone: row.phone || '0',
        address: '0',
        creditLevelId: credit.id,
        hasCreditLevel: true,
      },
    });

    const isFiscal = row.modality === 'NOTA_FISCAL';
    const invoiceCode = `${isFiscal ? 'NF' : 'NC'}-SEED-${String(i + 1).padStart(4, '0')}`;

    const sale = await prisma.sale.create({
      data: {
        saleCode,
        sellerId,
        clientId: client.id,
        saleType: 'REGULAR',
        status: isFiscal ? 'APROBADA_NOTA_FISCAL' : 'APROBADA_NOTA_COMUN',
        creditCondition: row.creditCode,
        creditLevelId: credit.id,
        creditDays: credit.creditDays,
        paymentStatus: 'PAGADA',
        subtotalUsd: 0,
        taxUsd: 0,
        totalUsd: 0,
        exchangeRateBs: 0,
        subtotalBs: 0,
        taxBs: 0,
        totalBs: 0,
        approvedBy: superadmin.id,
        approvedAt: SEED_HISTORICAL_DATE,
        deliveredAt: SEED_HISTORICAL_DATE,
        createdAt: SEED_HISTORICAL_DATE,
      },
    });

    await prisma.invoice.create({
      data: {
        saleId: sale.id,
        invoiceCode,
        invoiceType: row.modality,
        exchangeRateBs: 0,
        exchangeRateSource: 'SEED_HISTORICAL',
        subtotalBs: 0,
        taxBs: 0,
        totalBs: 0,
        creditCondition: row.creditCode,
        pdfUrl: `seed://invoices/${invoiceCode}.pdf`,
        issuedBy: superadmin.id,
        issuedAt: SEED_HISTORICAL_DATE,
        creditDays: credit.creditDays,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error('Error seeding database:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
