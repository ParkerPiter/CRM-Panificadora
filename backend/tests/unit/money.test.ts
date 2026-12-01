import { describe, expect, it } from 'vitest';
import { calculateBsTotalsFromItems, calculateSaleTotalsUsd } from '../../src/utils/money';

describe('Money & Currency Conversion Utilities', () => {
  it('calculates USD subtotal, tax, and total accurately for mixed tax rates', () => {
    // Arrange
    const lines = [
      { quantity: 10, unitPriceUsd: 1.25, taxRate: 16 },
      { quantity: 5, unitPriceUsd: 2.8, taxRate: 0 },
    ];

    // Act
    const result = calculateSaleTotalsUsd(lines);

    // Assert
    expect(result.subtotalUsd).toBe(26.5);
    expect(result.taxUsd).toBe(2.0);
    expect(result.totalUsd).toBe(28.5);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.totalUsd).toBe(14.5);
    expect(result.items[1]?.totalUsd).toBe(14.0);
  });

  it('converts USD line items to Bolivares freezing the exchange rate', () => {
    // Arrange
    const items = [
      { subtotalUsd: 12.5, taxRate: 16 },
      { subtotalUsd: 14.0, taxRate: 0 },
    ];
    const exchangeRateBs = 52.3456;

    // Act
    const bsTotals = calculateBsTotalsFromItems(items, exchangeRateBs);

    // Assert
    expect(bsTotals.exchangeRateBs).toBe(52.3456);
    expect(bsTotals.subtotalBs).toBe(1387.16);
    expect(bsTotals.taxBs).toBe(104.69);
    expect(bsTotals.totalBs).toBe(1491.85);
  });
});
