// node --experimental-strip-types src/lib/money.check.mjs  (desde frontend/)
import assert from "node:assert/strict";

import { calculateSaleTotals, totalInBs } from "./money.ts";

const totals = calculateSaleTotals([
  { quantity: 3, unitPriceUsd: 1.25, taxRate: 16 },
  { quantity: 2, unitPriceUsd: 2.8, taxRate: 0 },
]);
assert.equal(totals.subtotalUsd, 9.35);
assert.equal(totals.taxUsd, 0.6);
assert.equal(totals.totalUsd, 9.95);
assert.equal(totalInBs(totals.items, 40), 398);
console.log("money ok");
