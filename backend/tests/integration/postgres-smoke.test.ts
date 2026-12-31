import { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';

const shouldRunPgIntegration = process.env.RUN_PG_INTEGRATION === 'true';

describe.skipIf(!shouldRunPgIntegration)('PostgreSQL Schema & Connectivity Smoke Test', () => {
  it('connects to PostgreSQL and verifies all 15 CRM tables exist', async () => {
    const prisma = new PrismaClient();
    try {
      const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
      `;
      const names = new Set(tables.map((t) => t.tablename));

      const expectedTables = [
        'users',
        'refresh_tokens',
        'credit_levels',
        'clients',
        'products',
        'sales',
        'sale_items',
        'invoices',
        'returns',
        'return_items',
        'inventory_movements',
        'edit_requests',
        'notifications',
        'exchange_rates',
        'support_tickets',
        'push_subscriptions',
        'password_reset_tokens',
      ];

      for (const table of expectedTables) {
        expect(names.has(table)).toBe(true);
      }
    } finally {
      await prisma.$disconnect();
    }
  });
});
