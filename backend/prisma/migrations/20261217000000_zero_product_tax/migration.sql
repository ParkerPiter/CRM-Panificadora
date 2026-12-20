-- Migration: 20261217000000_zero_product_tax (UP)
-- La panificadora no cobra IVA: los productos quedan en 0%.

ALTER TABLE "products" ALTER COLUMN "tax_rate" SET DEFAULT 0;
UPDATE "products" SET "tax_rate" = 0;
