-- Migration: 20261204000000_add_invoice_pdf_data (UP)
-- Stores the generated Nota de Despacho PDF binary directly in PostgreSQL

ALTER TABLE "invoices" ADD COLUMN "pdf_data" BYTEA;
