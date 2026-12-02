const CURRENCY_DECIMALS = 2;
const RATE_DECIMALS = 4;

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundMoney(value: number): number {
  return roundToDecimals(value, CURRENCY_DECIMALS);
}

export function roundRate(value: number): number {
  return roundToDecimals(value, RATE_DECIMALS);
}

export interface SaleLineCalculationInput {
  quantity: number;
  unitPriceUsd: number;
  taxRate: number;
}

export interface SaleLineCalculationResult {
  quantity: number;
  unitPriceUsd: number;
  taxRate: number;
  subtotalUsd: number;
  taxUsd: number;
  totalUsd: number;
}

export interface SaleTotalsUsd {
  items: SaleLineCalculationResult[];
  subtotalUsd: number;
  taxUsd: number;
  totalUsd: number;
}

export interface SaleTotalsBs {
  exchangeRateBs: number;
  subtotalBs: number;
  taxBs: number;
  totalBs: number;
}

/**
 * Computes item-level and header-level USD totals using each product's tax rate.
 */
export function calculateSaleTotalsUsd(lines: SaleLineCalculationInput[]): SaleTotalsUsd {
  const calculatedItems: SaleLineCalculationResult[] = lines.map((line) => {
    const subtotalUsd = roundMoney(line.quantity * line.unitPriceUsd);
    const taxUsd = roundMoney(subtotalUsd * (line.taxRate / 100));
    const totalUsd = roundMoney(subtotalUsd + taxUsd);

    return {
      quantity: roundMoney(line.quantity),
      unitPriceUsd: roundRate(line.unitPriceUsd),
      taxRate: roundMoney(line.taxRate),
      subtotalUsd,
      taxUsd,
      totalUsd,
    };
  });

  const subtotalUsd = roundMoney(
    calculatedItems.reduce((acc, item) => acc + item.subtotalUsd, 0)
  );
  const taxUsd = roundMoney(
    calculatedItems.reduce((acc, item) => acc + item.taxUsd, 0)
  );
  const totalUsd = roundMoney(subtotalUsd + taxUsd);

  return {
    items: calculatedItems,
    subtotalUsd,
    taxUsd,
    totalUsd,
  };
}

/**
 * Converts USD sale totals into Bolivares (Bs.) freezing the applied exchange rate.
 */
export function calculateBsTotalsFromItems(
  items: Array<{ subtotalUsd: number; taxRate: number }>,
  exchangeRateBs: number
): SaleTotalsBs {
  const normalizedRate = roundRate(exchangeRateBs);
  let subtotalBsSum = 0;
  let taxBsSum = 0;

  for (const item of items) {
    const itemSubtotalBs = roundMoney(item.subtotalUsd * normalizedRate);
    const itemTaxBs = roundMoney(itemSubtotalBs * (item.taxRate / 100));
    subtotalBsSum += itemSubtotalBs;
    taxBsSum += itemTaxBs;
  }

  const subtotalBs = roundMoney(subtotalBsSum);
  const taxBs = roundMoney(taxBsSum);
  const totalBs = roundMoney(subtotalBs + taxBs);

  return {
    exchangeRateBs: normalizedRate,
    subtotalBs,
    taxBs,
    totalBs,
  };
}
