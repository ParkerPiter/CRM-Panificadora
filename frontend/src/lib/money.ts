/** Mismo redondeo que backend/src/utils/money.ts. */
export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export interface SaleLine {
  quantity: number;
  unitPriceUsd: number;
}

const sum = (values: number[]) => roundTo(values.reduce((total, value) => total + value, 0));

/** Vista previa de una venta (sin IVA: la panificadora no lo cobra). El backend fija el importe final. */
export function calculateSaleTotals(lines: SaleLine[]) {
  const items = lines.map((line) => ({
    subtotalUsd: roundTo(line.quantity * line.unitPriceUsd),
  }));
  return { items, totalUsd: sum(items.map((item) => item.subtotalUsd)) };
}

/** Total en bolívares: convierte cada línea con la tasa, como hace la nota de despacho. */
export function totalInBs(items: { subtotalUsd: number }[], rate: number): number {
  return sum(items.map((item) => roundTo(item.subtotalUsd * roundTo(rate, 4))));
}
