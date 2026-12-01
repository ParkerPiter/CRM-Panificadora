import { describe, expect, it } from 'vitest';
import { generateInvoiceCode, generateReturnCode, generateSaleCode } from '../../src/utils/codes';
import { calculateDueDate, isWithinReturnWindow, toUtcDateOnly } from '../../src/utils/dates';

describe('Date & Business Window Utilities', () => {
  it('returns null due date for cash sales (creditDays <= 0)', () => {
    const base = new Date('2026-12-01T15:30:00.000Z');
    expect(calculateDueDate(base, 0)).toBeNull();
  });

  it('calculates exact UTC due date for positive creditDays', () => {
    const base = new Date('2026-12-01T15:30:00.000Z');
    const due = calculateDueDate(base, 15);
    expect(due?.toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });

  it('allows returns within 5 days inclusive and blocks after 5 days', () => {
    const deliveredAt = new Date('2026-12-01T10:00:00.000Z');
    const withinFourDays = new Date('2026-12-05T10:00:00.000Z');
    const exactFiveDays = new Date('2026-12-06T10:00:00.000Z');
    const pastFiveDays = new Date('2026-12-06T10:00:01.000Z');

    expect(isWithinReturnWindow(deliveredAt, withinFourDays, 5)).toBe(true);
    expect(isWithinReturnWindow(deliveredAt, exactFiveDays, 5)).toBe(true);
    expect(isWithinReturnWindow(deliveredAt, pastFiveDays, 5)).toBe(false);
    expect(isWithinReturnWindow(null, withinFourDays, 5)).toBe(false);
  });

  it('normalizes dates to UTC midnight', () => {
    const normalized = toUtcDateOnly(new Date('2026-12-01T23:59:59.000Z'));
    expect(normalized.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});

describe('Document Code Generators', () => {
  it('generates expected prefixes for sales, invoices, and returns', () => {
    const fixedDate = new Date('2026-12-01T12:00:00.000Z');

    expect(generateSaleCode(fixedDate)).toMatch(/^VTA-20261201-[A-F0-9]{6}$/);
    expect(generateInvoiceCode('NOTA_COMUN', fixedDate)).toMatch(/^NC-2026-[A-F0-9]{6}$/);
    expect(generateInvoiceCode('NOTA_FISCAL', fixedDate)).toMatch(/^NF-2026-[A-F0-9]{6}$/);
    expect(generateReturnCode(fixedDate)).toMatch(/^DEV-20261201-[A-F0-9]{6}$/);
  });
});
