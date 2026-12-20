// node --experimental-strip-types src/lib/money.check.mjs  (desde frontend/)
import assert from "node:assert/strict";

import { calculateSaleTotals, totalInBs } from "./money.ts";

const totals = calculateSaleTotals([
  { quantity: 3, unitPriceUsd: 1.25 },
  { quantity: 2, unitPriceUsd: 2.8 },
]);
assert.equal(totals.totalUsd, 9.35);
assert.equal(totalInBs(totals.items, 40), 374);
console.log("money ok");
