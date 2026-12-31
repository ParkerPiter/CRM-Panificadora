-- Migration: 20261204000000_add_invoice_pdf_data (DOWN)

ALTER TABLE "invoices" DROP COLUMN IF EXISTS "pdf_data";
