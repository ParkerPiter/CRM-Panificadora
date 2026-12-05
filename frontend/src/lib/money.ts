/** Mismo redondeo que backend/src/utils/money.ts. */
export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export interface SaleLine {
  quantity: number;
  unitPriceUsd: number;
  taxRate: number;
}

const sum = (values: number[]) => roundTo(values.reduce((total, value) => total + value, 0));

/** Vista previa de una venta: mismo cálculo por línea que el backend, que es quien fija el importe final. */
export function calculateSaleTotals(lines: SaleLine[]) {
  const items = lines.map((line) => {
    const subtotalUsd = roundTo(line.quantity * line.unitPriceUsd);
    const taxUsd = roundTo(subtotalUsd * (line.taxRate / 100));
    return { subtotalUsd, taxUsd, totalUsd: roundTo(subtotalUsd + taxUsd), taxRate: line.taxRate };
  });
  const subtotalUsd = sum(items.map((item) => item.subtotalUsd));
  const taxUsd = sum(items.map((item) => item.taxUsd));
  return { items, subtotalUsd, taxUsd, totalUsd: roundTo(subtotalUsd + taxUsd) };
}

/** Total en bolívares: convierte cada línea y le aplica su IVA, como hace la factura. */
export function totalInBs(items: { subtotalUsd: number; taxRate: number }[], rate: number): number {
  const lines = items.map((item) => {
    const subtotal = roundTo(item.subtotalUsd * roundTo(rate, 4));
    return roundTo(subtotal + roundTo(subtotal * (item.taxRate / 100)));
  });
  return sum(lines);
}
