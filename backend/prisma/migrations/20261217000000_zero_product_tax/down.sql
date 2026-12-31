-- Migration: 20261217000000_zero_product_tax (DOWN)

ALTER TABLE "products" ALTER COLUMN "tax_rate" SET DEFAULT 16.00;
