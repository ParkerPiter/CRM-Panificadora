import { MovementType, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;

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

  await prisma.user.upsert({
    where: { username: 'vendedor1' },
    update: {},
    create: {
      username: 'vendedor1',
      email: 'vendedor1@panificadora-santacruz.local',
      passwordHash,
      fullName: 'Carlos Mendoza (Ruta Norte)',
      role: UserRole.VENDEDOR,
    },
  });

  const defaultCreditLevels = [
    {
      code: 'CONTADO',
      name: 'Contado',
      creditDays: 0,
      description: 'Pago inmediato contra entrega o pedido',
    },
    {
      code: 'NIVEL_1',
      name: 'Nivel 1 (Crédito Corto)',
      creditDays: 7,
      description: 'Plazo parametrizable inicial de 7 días',
    },
    {
      code: 'NIVEL_2',
      name: 'Nivel 2 (Crédito Medio)',
      creditDays: 15,
      description: 'Plazo parametrizable inicial de 15 días',
    },
    {
      code: 'NIVEL_3',
      name: 'Nivel 3 (Crédito Extendido)',
      creditDays: 30,
      description: 'Plazo parametrizable inicial de 30 días',
    },
  ];

  for (const level of defaultCreditLevels) {
    await prisma.creditLevel.upsert({
      where: { code: level.code },
      update: {},
      create: level,
    });
  }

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
