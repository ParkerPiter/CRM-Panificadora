import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

type AnyRecord = Record<string, any>;

function matchesWhere(row: AnyRecord, where?: AnyRecord): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === 'OR' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesWhere(row, sub))) return false;
      continue;
    }
    if (key === 'AND' && Array.isArray(cond)) {
      if (!cond.every((sub) => matchesWhere(row, sub))) return false;
      continue;
    }
    if (key === 'items' && cond && typeof cond === 'object' && 'some' in cond) {
      const items = (row._items as AnyRecord[]) ?? [];
      if (!items.some((item) => matchesWhere(item, cond.some))) return false;
      continue;
    }
    if (key === 'sale' && cond && typeof cond === 'object') {
      if (!row._sale || !matchesWhere(row._sale, cond)) return false;
      continue;
    }
    const val = row[key];
    if (cond === null) {
      if (val !== null && val !== undefined) return false;
      continue;
    }
    if (typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond && Array.isArray(cond.in)) {
        if (!cond.in.includes(val)) return false;
      }
      if ('not' in cond) {
        if (val === cond.not) return false;
      }
      if ('gte' in cond && cond.gte !== undefined) {
        if (!(new Date(val) >= new Date(cond.gte))) return false;
      }
      if ('gt' in cond && cond.gt !== undefined) {
        if (val instanceof Date || cond.gt instanceof Date) {
          if (!(new Date(val) > new Date(cond.gt))) return false;
        } else if (!(Number(val) > Number(cond.gt))) {
          return false;
        }
      }
      if ('lt' in cond && cond.lt !== undefined) {
        if (val === null || val === undefined) return false;
        if (!(new Date(val) < new Date(cond.lt))) return false;
      }
      if ('lte' in cond && cond.lte !== undefined) {
        if (!(new Date(val) <= new Date(cond.lte))) return false;
      }
      if ('contains' in cond && typeof cond.contains === 'string') {
        const hay = String(val ?? '');
        const needle = cond.contains;
        if (cond.mode === 'insensitive') {
          if (!hay.toLowerCase().includes(needle.toLowerCase())) return false;
        } else if (!hay.includes(needle)) {
          return false;
        }
      }
      continue;
    }
    if (val instanceof Date && cond instanceof Date) {
      if (val.getTime() !== cond.getTime()) return false;
      continue;
    }
    if (val !== cond) return false;
  }
  return true;
}

function applySelect(row: AnyRecord, select?: AnyRecord): AnyRecord {
  if (!select) return { ...row };
  const result: AnyRecord = {};
  for (const [k, v] of Object.entries(select)) {
    if (v === true) {
      result[k] = row[k];
    } else if (v && typeof v === 'object' && row[k] && typeof row[k] === 'object') {
      result[k] = applySelect(row[k], v.select ?? v);
    }
  }
  return result;
}

function sortRows(rows: AnyRecord[], orderBy?: AnyRecord | AnyRecord[]): AnyRecord[] {
  if (!orderBy) return rows;
  const orders = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const order of orders) {
      const [field, dir] = Object.entries(order)[0] ?? [];
      if (!field) continue;
      const av = a[field];
      const bv = b[field];
      if (av === bv) continue;
      if (av === null || av === undefined) return dir === 'asc' ? -1 : 1;
      if (bv === null || bv === undefined) return dir === 'asc' ? 1 : -1;
      const cmp =
        av instanceof Date && bv instanceof Date
          ? av.getTime() - bv.getTime()
          : av < bv
            ? -1
            : 1;
      if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

export function createInMemoryPrisma(): PrismaClient {
  const db = {
    users: new Map<string, AnyRecord>(),
    refreshTokens: new Map<string, AnyRecord>(),
    pushSubscriptions: new Map<string, AnyRecord>(),
    passwordResetTokens: new Map<string, AnyRecord>(),
    creditLevels: new Map<string, AnyRecord>(),
    clients: new Map<string, AnyRecord>(),
    products: new Map<string, AnyRecord>(),
    sales: new Map<string, AnyRecord>(),
    saleItems: new Map<string, AnyRecord>(),
    invoices: new Map<string, AnyRecord>(),
    returns: new Map<string, AnyRecord>(),
    returnItems: new Map<string, AnyRecord>(),
    inventoryMovements: new Map<string, AnyRecord>(),
    editRequests: new Map<string, AnyRecord>(),
    notifications: new Map<string, AnyRecord>(),
    exchangeRates: new Map<string, AnyRecord>(),
    supportTickets: new Map<string, AnyRecord>(),
    paymentAlertConfigs: new Map<string, AnyRecord>(),
    paymentPendingRecords: new Map<string, AnyRecord>(),
  };

  const hydrateClient = (c: AnyRecord, include?: AnyRecord) => {
    const out = { ...c };
    if (include?.creditLevel) {
      out.creditLevel = c.creditLevelId ? db.creditLevels.get(c.creditLevelId) ?? null : null;
    }
    if (include?.seller) {
      const seller = db.users.get(c.sellerId);
      out.seller = seller
        ? applySelect(seller, include.seller.select)
        : null;
    }
    if (include?.sales) {
      const clientSales = Array.from(db.sales.values()).filter(
        (s) => s.clientId === c.id && matchesWhere(s, include.sales.where)
      );
      out.sales = clientSales.map((s) => {
        const mapped = include.sales.select ? applySelect(s, include.sales.select) : { ...s };
        if (include.sales.select?.invoice) {
          const inv = Array.from(db.invoices.values()).find((i) => i.saleId === s.id) ?? null;
          mapped.invoice = inv
            ? applySelect(inv, include.sales.select.invoice.select)
            : null;
        }
        return mapped;
      });
    }
    return out;
  };

  const hydrateSale = (s: AnyRecord, include?: AnyRecord) => {
    const out: AnyRecord = { ...s };
    const saleItemsList = Array.from(db.saleItems.values()).filter((i) => i.saleId === s.id);
    out._items = saleItemsList;

    if (include?.client) {
      const client = db.clients.get(s.clientId);
      out.client = client
        ? hydrateClient(client, include.client.include)
        : null;
    }
    if (include?.seller) {
      const seller = db.users.get(s.sellerId);
      out.seller = seller ? applySelect(seller, include.seller.select) : null;
    }
    if (include?.items) {
      const ordered = sortRows(saleItemsList, include.items.orderBy);
      out.items = ordered.map((item) => {
        if (include.items.include?.product) {
          const prod = db.products.get(item.productId);
          return {
            ...item,
            product: prod
              ? applySelect(prod, include.items.include.product.select)
              : null,
          };
        }
        return { ...item };
      });
    }
    if (include?.invoice) {
      const inv = Array.from(db.invoices.values()).find((i) => i.saleId === s.id) ?? null;
      out.invoice = inv ? applySelect(inv, include.invoice.select) : null;
    }
    if (include?.editRequests) {
      const list = Array.from(db.editRequests.values()).filter((e) => e.saleId === s.id);
      out.editRequests = sortRows(list, include.editRequests.orderBy);
    }
    if (include?.returns) {
      const rets = Array.from(db.returns.values()).filter((r) => r.saleId === s.id);
      out.returns = sortRows(rets, include.returns.orderBy).map((r) => ({
        ...r,
        items: Array.from(db.returnItems.values()).filter((ri) => ri.returnId === r.id),
      }));
    }
    return out;
  };

  const hydrateReturn = (r: AnyRecord, include?: AnyRecord) => {
    const out: AnyRecord = { ...r };
    if (include?.client) {
      const c = db.clients.get(r.clientId);
      out.client = c ? applySelect(c, include.client.select) : null;
    }
    if (include?.seller) {
      const s = db.users.get(r.sellerId);
      out.seller = s ? applySelect(s, include.seller.select) : null;
    }
    if (include?.sale) {
      const sale = db.sales.get(r.saleId);
      out.sale = sale ? applySelect(sale, include.sale.select) : null;
    }
    if (include?.items) {
      const rItems = Array.from(db.returnItems.values()).filter((ri) => ri.returnId === r.id);
      out.items = rItems.map((ri) => {
        if (include.items.include?.product) {
          const p = db.products.get(ri.productId);
          return {
            ...ri,
            product: p ? applySelect(p, include.items.include.product.select) : null,
          };
        }
        return { ...ri };
      });
    }
    return out;
  };

  const prismaMock: AnyRecord = {
    user: {
      async findUnique({ where, select }: AnyRecord) {
        const row = Array.from(db.users.values()).find((u) => matchesWhere(u, where)) ?? null;
        return row ? applySelect(row, select) : null;
      },
      async findFirst({ where, select }: AnyRecord) {
        const row = Array.from(db.users.values()).find((u) => matchesWhere(u, where)) ?? null;
        return row ? applySelect(row, select) : null;
      },
      async findMany({ where, select, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.users.values()).filter((u) => matchesWhere(u, where)),
          orderBy
        );
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((u) => applySelect(u, select));
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.users.values()).filter((u) => matchesWhere(u, where)).length;
      },
      async create({ data, select }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: data.id ?? crypto.randomUUID(),
          isActive: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.users.set(row.id, row);
        return applySelect(row, select);
      },
      async update({ where, data, select }: AnyRecord) {
        const existing = db.users.get(where.id);
        if (!existing) throw new Error('User not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.users.set(updated.id, updated);
        return applySelect(updated, select);
      },
    },

    refreshToken: {
      async findFirst({ where, include }: AnyRecord) {
        const row =
          Array.from(db.refreshTokens.values()).find((r) => matchesWhere(r, where)) ?? null;
        if (!row) return null;
        if (include?.user) {
          return { ...row, user: db.users.get(row.userId) ?? null };
        }
        return { ...row };
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          revokedAt: null,
          createdAt: new Date(),
          ...data,
        };
        db.refreshTokens.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.refreshTokens.get(where.id);
        if (!existing) throw new Error('RefreshToken not found');
        const updated = { ...existing, ...data };
        db.refreshTokens.set(updated.id, updated);
        return { ...updated };
      },
      async updateMany({ where, data }: AnyRecord) {
        let count = 0;
        for (const [id, row] of db.refreshTokens.entries()) {
          if (matchesWhere(row, where)) {
            db.refreshTokens.set(id, { ...row, ...data });
            count++;
          }
        }
        return { count };
      },
    },

    creditLevel: {
      async findUnique({ where }: AnyRecord) {
        return (
          Array.from(db.creditLevels.values()).find((c) => matchesWhere(c, where)) ?? null
        );
      },
      async findFirst({ where }: AnyRecord) {
        return (
          Array.from(db.creditLevels.values()).find((c) => matchesWhere(c, where)) ?? null
        );
      },
      async findMany({ where, orderBy }: AnyRecord = {}) {
        return sortRows(
          Array.from(db.creditLevels.values()).filter((c) => matchesWhere(c, where)),
          orderBy
        );
      },
      async create({ data }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          isActive: true,
          creditDays: null,
          description: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.creditLevels.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.creditLevels.get(where.id);
        if (!existing) throw new Error('CreditLevel not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.creditLevels.set(updated.id, updated);
        return { ...updated };
      },
    },

    client: {
      async findFirst({ where, include }: AnyRecord) {
        const row = Array.from(db.clients.values()).find((c) => matchesWhere(c, where)) ?? null;
        return row ? hydrateClient(row, include) : null;
      },
      async findMany({ where, include, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.clients.values()).filter((c) => matchesWhere(c, where)),
          orderBy
        );
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((c) => hydrateClient(c, include));
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.clients.values()).filter((c) => matchesWhere(c, where)).length;
      },
      async create({ data, include }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          isActive: true,
          deletedAt: null,
          creditLevelId: null,
          hasCreditLevel: false,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.clients.set(row.id, row);
        return hydrateClient(row, include);
      },
      async update({ where, data, include }: AnyRecord) {
        const existing = db.clients.get(where.id);
        if (!existing) throw new Error('Client not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.clients.set(updated.id, updated);
        return hydrateClient(updated, include);
      },
    },

    product: {
      async findUnique({ where }: AnyRecord) {
        return Array.from(db.products.values()).find((p) => matchesWhere(p, where)) ?? null;
      },
      async findFirst({ where }: AnyRecord) {
        return Array.from(db.products.values()).find((p) => matchesWhere(p, where)) ?? null;
      },
      async findMany({ where, select, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.products.values()).filter((p) => matchesWhere(p, where)),
          orderBy
        );
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((p) => applySelect(p, select));
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.products.values()).filter((p) => matchesWhere(p, where)).length;
      },
      async create({ data }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          isActive: true,
          deletedAt: null,
          taxRate: 16,
          currentStock: 0,
          minStockAlert: 10,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.products.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.products.get(where.id);
        if (!existing) throw new Error('Product not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.products.set(updated.id, updated);
        return { ...updated };
      },
    },

    sale: {
      async findUnique({ where, include }: AnyRecord) {
        const row = Array.from(db.sales.values()).find((s) => matchesWhere(s, where)) ?? null;
        return row ? hydrateSale(row, include) : null;
      },
      async findUniqueOrThrow({ where, include }: AnyRecord) {
        const row = await this.findUnique({ where, include });
        if (!row) throw new Error('Sale not found');
        return row;
      },
      async findMany({ where, include, select, orderBy, skip = 0, take }: AnyRecord = {}) {
        const hydratedAll = Array.from(db.sales.values()).map((s) => hydrateSale(s, include));
        const filtered = sortRows(
          hydratedAll.filter((s) => matchesWhere(s, where)),
          orderBy
        );
        const sliced = take !== undefined ? filtered.slice(skip, skip + take) : filtered.slice(skip);
        if (select) return sliced.map((s) => applySelect(s, select));
        return sliced;
      },
      async count({ where }: AnyRecord = {}) {
        const hydratedAll = Array.from(db.sales.values()).map((s) => hydrateSale(s));
        return hydratedAll.filter((s) => matchesWhere(s, where)).length;
      },
      async create({ data, include }: AnyRecord) {
        const now = new Date();
        const { items, ...rest } = data;
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          status: 'PENDIENTE_APROBACION',
          exchangeRateBs: null,
          subtotalBs: null,
          taxBs: null,
          totalBs: null,
          approvedBy: null,
          approvedAt: null,
          deliveredAt: null,
          hasReturn: false,
          dueDate: null,
          createdAt: now,
          updatedAt: now,
          ...rest,
        };
        db.sales.set(row.id, row);

        if (items?.create && Array.isArray(items.create)) {
          for (const item of items.create) {
            const itemRow: AnyRecord = {
              id: crypto.randomUUID(),
              saleId: row.id,
              ...item,
            };
            db.saleItems.set(itemRow.id, itemRow);
          }
        }
        return hydrateSale(row, include);
      },
      async update({ where, data, include, select }: AnyRecord) {
        const existing = db.sales.get(where.id);
        if (!existing) throw new Error('Sale not found');
        const { items, ...rest } = data;
        const updated = { ...existing, ...rest, updatedAt: new Date() };
        db.sales.set(updated.id, updated);
        if (items?.create && Array.isArray(items.create)) {
          for (const item of items.create) {
            const itemRow: AnyRecord = {
              id: crypto.randomUUID(),
              saleId: updated.id,
              ...item,
            };
            db.saleItems.set(itemRow.id, itemRow);
          }
        }
        const hydrated = hydrateSale(updated, include);
        return select ? applySelect(hydrated, select) : hydrated;
      },
      async updateMany({ where, data }: AnyRecord) {
        let count = 0;
        for (const [id, row] of db.sales.entries()) {
          if (matchesWhere(row, where)) {
            db.sales.set(id, { ...row, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },

    saleItem: {
      async deleteMany({ where }: AnyRecord) {
        let count = 0;
        for (const [id, row] of db.saleItems.entries()) {
          if (matchesWhere(row, where)) {
            db.saleItems.delete(id);
            count++;
          }
        }
        return { count };
      },
      async groupBy({ by, where, take }: AnyRecord) {
        const itemsWithSale = Array.from(db.saleItems.values()).map((item) => ({
          ...item,
          _sale: db.sales.get(item.saleId) ?? null,
        }));
        const filtered = itemsWithSale.filter((item) => matchesWhere(item, where));
        const keyField = by[0] as string;
        const buckets = new Map<string, { qty: number; usd: number }>();
        for (const item of filtered) {
          const k = String(item[keyField]);
          const prev = buckets.get(k) ?? { qty: 0, usd: 0 };
          buckets.set(k, {
            qty: prev.qty + Number(item.quantity),
            usd: prev.usd + Number(item.totalUsd),
          });
        }
        const results = Array.from(buckets.entries())
          .map(([keyVal, sums]) => ({
            [keyField]: keyVal,
            _sum: { quantity: sums.qty, totalUsd: sums.usd },
          }))
          .sort((a, b) => Number(b._sum.quantity) - Number(a._sum.quantity));
        return take ? results.slice(0, take) : results;
      },
    },

    invoice: {
      async findUnique({ where, include }: AnyRecord) {
        const row =
          Array.from(db.invoices.values()).find((i) => matchesWhere(i, where)) ?? null;
        if (!row) return null;
        if (include?.sale) {
          const sale = db.sales.get(row.saleId);
          return {
            ...row,
            sale: sale ? applySelect(sale, include.sale.select) : null,
          };
        }
        return { ...row };
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          issuedAt: new Date(),
          ...data,
        };
        db.invoices.set(row.id, row);
        return { ...row };
      },
    },

    return: {
      async findUnique({ where }: AnyRecord) {
        return Array.from(db.returns.values()).find((r) => matchesWhere(r, where)) ?? null;
      },
      async findMany({ where, include, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.returns.values()).filter((r) => matchesWhere(r, where)),
          orderBy
        );
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((r) => hydrateReturn(r, include));
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.returns.values()).filter((r) => matchesWhere(r, where)).length;
      },
      async create({ data, include }: AnyRecord) {
        const { items, ...rest } = data;
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          status: 'REGISTRADA',
          reviewedBy: null,
          reviewedAt: null,
          createdAt: new Date(),
          ...rest,
        };
        db.returns.set(row.id, row);
        if (items?.create && Array.isArray(items.create)) {
          for (const item of items.create) {
            const rItem: AnyRecord = {
              id: crypto.randomUUID(),
              returnId: row.id,
              ...item,
            };
            db.returnItems.set(rItem.id, rItem);
          }
        }
        return hydrateReturn(row, include);
      },
      async update({ where, data, include }: AnyRecord) {
        const existing = db.returns.get(where.id);
        if (!existing) throw new Error('Return not found');
        const updated = { ...existing, ...data };
        db.returns.set(updated.id, updated);
        return hydrateReturn(updated, include);
      },
    },

    inventoryMovement: {
      async findMany({ where, include, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.inventoryMovements.values()).filter((m) => matchesWhere(m, where)),
          orderBy
        );
        const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
        return sliced.map((m) => {
          const out: AnyRecord = { ...m };
          if (include?.product) {
            const p = db.products.get(m.productId);
            out.product = p ? applySelect(p, include.product.select) : null;
          }
          if (include?.creator) {
            const u = db.users.get(m.createdBy);
            out.creator = u ? applySelect(u, include.creator.select) : null;
          }
          if (include?.referenceSale) {
            const s = m.referenceSaleId ? db.sales.get(m.referenceSaleId) : null;
            out.referenceSale = s ? applySelect(s, include.referenceSale.select) : null;
          }
          if (include?.referenceReturn) {
            const r = m.referenceReturnId ? db.returns.get(m.referenceReturnId) : null;
            out.referenceReturn = r ? applySelect(r, include.referenceReturn.select) : null;
          }
          return out;
        });
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.inventoryMovements.values()).filter((m) =>
          matchesWhere(m, where)
        ).length;
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          ...data,
        };
        db.inventoryMovements.set(row.id, row);
        return { ...row };
      },
    },

    editRequest: {
      async findUnique({ where, include }: AnyRecord) {
        const row =
          Array.from(db.editRequests.values()).find((e) => matchesWhere(e, where)) ?? null;
        if (!row) return null;
        if (include?.sale) {
          return { ...row, sale: db.sales.get(row.saleId) ?? null };
        }
        return { ...row };
      },
      async findFirst({ where }: AnyRecord) {
        return (
          Array.from(db.editRequests.values()).find((e) => matchesWhere(e, where)) ?? null
        );
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.editRequests.values()).filter((e) => matchesWhere(e, where))
          .length;
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          status: 'PENDIENTE',
          reviewedBy: null,
          reviewedAt: null,
          createdAt: new Date(),
          ...data,
        };
        db.editRequests.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.editRequests.get(where.id);
        if (!existing) throw new Error('EditRequest not found');
        const updated = { ...existing, ...data };
        db.editRequests.set(updated.id, updated);
        return { ...updated };
      },
    },

    passwordResetToken: {
      async findFirst({ where, include }: AnyRecord) {
        const row =
          Array.from(db.passwordResetTokens.values()).find((r) => matchesWhere(r, where)) ?? null;
        if (!row) return null;
        return include?.user ? { ...row, user: db.users.get(row.userId) ?? null } : { ...row };
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = { id: crypto.randomUUID(), usedAt: null, createdAt: new Date(), ...data };
        db.passwordResetTokens.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.passwordResetTokens.get(where.id);
        if (!existing) throw new Error('PasswordResetToken not found');
        const updated = { ...existing, ...data };
        db.passwordResetTokens.set(updated.id, updated);
        return { ...updated };
      },
      async updateMany({ where, data }: AnyRecord) {
        let count = 0;
        for (const [id, row] of db.passwordResetTokens.entries()) {
          if (matchesWhere(row, where)) {
            db.passwordResetTokens.set(id, { ...row, ...data });
            count++;
          }
        }
        return { count };
      },
    },

    pushSubscription: {
      async findUnique({ where }: AnyRecord) {
        return (
          Array.from(db.pushSubscriptions.values()).find((r) => matchesWhere(r, where)) ?? null
        );
      },
      async findMany({ where }: AnyRecord = {}) {
        return Array.from(db.pushSubscriptions.values()).filter((r) => matchesWhere(r, where));
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        db.pushSubscriptions.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.pushSubscriptions.get(where.id);
        if (!existing) throw new Error('PushSubscription not found');
        const updated = { ...existing, ...data };
        db.pushSubscriptions.set(updated.id, updated);
        return { ...updated };
      },
      async deleteMany({ where }: AnyRecord = {}) {
        let count = 0;
        for (const [id, row] of Array.from(db.pushSubscriptions.entries())) {
          if (matchesWhere(row, where)) {
            db.pushSubscriptions.delete(id);
            count++;
          }
        }
        return { count };
      },
    },

    notification: {
      async findFirst({ where }: AnyRecord = {}) {
        return Array.from(db.notifications.values()).find((n) => matchesWhere(n, where)) ?? null;
      },
      async findUnique({ where }: AnyRecord) {
        return (
          Array.from(db.notifications.values()).find((n) => matchesWhere(n, where)) ?? null
        );
      },
      async findMany({ where, orderBy, skip = 0, take }: AnyRecord = {}) {
        const list = sortRows(
          Array.from(db.notifications.values()).filter((n) => matchesWhere(n, where)),
          orderBy
        );
        return take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      },
      async count({ where }: AnyRecord = {}) {
        return Array.from(db.notifications.values()).filter((n) => matchesWhere(n, where))
          .length;
      },
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          isRead: false,
          createdAt: new Date(),
          ...data,
        };
        db.notifications.set(row.id, row);
        return { ...row };
      },
      async createMany({ data }: AnyRecord) {
        for (const item of data) {
          const row: AnyRecord = {
            id: crypto.randomUUID(),
            isRead: false,
            createdAt: new Date(),
            ...item,
          };
          db.notifications.set(row.id, row);
        }
        return { count: data.length };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.notifications.get(where.id);
        if (!existing) throw new Error('Notification not found');
        const updated = { ...existing, ...data };
        db.notifications.set(updated.id, updated);
        return { ...updated };
      },
    },

    exchangeRate: {
      async findUnique({ where }: AnyRecord) {
        return (
          Array.from(db.exchangeRates.values()).find((r) => matchesWhere(r, where)) ?? null
        );
      },
      async findFirst({ orderBy }: AnyRecord = {}) {
        const list = sortRows(Array.from(db.exchangeRates.values()), orderBy);
        return list[0] ?? null;
      },
      async upsert({ where, update, create }: AnyRecord) {
        const existing = Array.from(db.exchangeRates.values()).find((r) =>
          matchesWhere(r, where)
        );
        if (existing) {
          const updated = { ...existing, ...update };
          db.exchangeRates.set(updated.id, updated);
          return { ...updated };
        }
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          fetchedAt: new Date(),
          ...create,
        };
        db.exchangeRates.set(row.id, row);
        return { ...row };
      },
    },

    supportTicket: {
      async create({ data }: AnyRecord) {
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          ...data,
        };
        db.supportTickets.set(row.id, row);
        return { ...row };
      },
    },

    paymentAlertConfig: {
      async findUnique({ where }: AnyRecord) {
        return (
          Array.from(db.paymentAlertConfigs.values()).find((c) => matchesWhere(c, where)) ??
          null
        );
      },
      async create({ data }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          daysThreshold: 5,
          morningHour: 7,
          eveningHour: 20,
          isActive: true,
          updatedBy: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.paymentAlertConfigs.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.paymentAlertConfigs.get(where.id);
        if (!existing) throw new Error('PaymentAlertConfig not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.paymentAlertConfigs.set(updated.id, updated);
        return { ...updated };
      },
    },

    paymentPendingRecord: {
      async findMany({ where, include }: AnyRecord = {}) {
        const rows = Array.from(db.paymentPendingRecords.values()).map((r) => ({
          ...r,
          _sale: db.sales.get(r.saleId) ?? null,
        }));
        const filtered = rows.filter((r) => matchesWhere(r, where));
        return filtered.map((r) => {
          const out: AnyRecord = { ...r };
          delete out._sale;
          if (include?.sale) {
            const s = db.sales.get(r.saleId);
            out.sale = s ? applySelect(s, include.sale.select) : null;
          }
          if (include?.client) {
            const c = db.clients.get(r.clientId);
            out.client = c ? applySelect(c, include.client.select) : null;
          }
          if (include?.seller) {
            const u = db.users.get(r.sellerId);
            out.seller = u ? applySelect(u, include.seller.select) : null;
          }
          return out;
        });
      },
      async create({ data }: AnyRecord) {
        const now = new Date();
        const row: AnyRecord = {
          id: crypto.randomUUID(),
          status: 'PENDIENTE',
          generatedAt: now,
          lastAlertedAt: null,
          resolvedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        db.paymentPendingRecords.set(row.id, row);
        return { ...row };
      },
      async update({ where, data }: AnyRecord) {
        const existing = db.paymentPendingRecords.get(where.id);
        if (!existing) throw new Error('PaymentPendingRecord not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.paymentPendingRecords.set(updated.id, updated);
        return { ...updated };
      },
      async updateMany({ where, data }: AnyRecord) {
        let count = 0;
        for (const [id, row] of db.paymentPendingRecords.entries()) {
          if (matchesWhere(row, where)) {
            db.paymentPendingRecords.set(id, { ...row, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },

    async $queryRaw(strings: TemplateStringsArray, ...values: unknown[]) {
      const sql = strings.join('?');
      const id = String(values[0]);
      if (sql.includes('FROM products')) {
        const prod = db.products.get(id);
        if (!prod || prod.deletedAt !== null) return [];
        return [
          {
            id: prod.id,
            name: prod.name,
            current_stock: prod.currentStock,
            min_stock_alert: prod.minStockAlert,
          },
        ];
      }
      if (sql.includes('FROM sales')) {
        const sale = db.sales.get(id);
        if (!sale) return [];
        return [{ id: sale.id, status: sale.status }];
      }
      return [];
    },

    async $transaction<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
      return fn(prismaMock as unknown as PrismaClient);
    },
  };

  return prismaMock as unknown as PrismaClient;
}
