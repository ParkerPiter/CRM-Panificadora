-- Migration: 20261201000000_init (DOWN)
-- Reverts initial schema for CRM Panificadora Santa Cruz

DROP TABLE IF EXISTS "support_tickets";
DROP TABLE IF EXISTS "exchange_rates";
DROP TABLE IF EXISTS "notifications";
DROP TABLE IF EXISTS "edit_requests";
DROP TABLE IF EXISTS "inventory_movements";
DROP TABLE IF EXISTS "return_items";
DROP TABLE IF EXISTS "returns";
DROP TABLE IF EXISTS "invoices";
DROP TABLE IF EXISTS "sale_items";
DROP TABLE IF EXISTS "sales";
DROP TABLE IF EXISTS "products";
DROP TABLE IF EXISTS "clients";
DROP TABLE IF EXISTS "credit_levels";
DROP TABLE IF EXISTS "refresh_tokens";
DROP TABLE IF EXISTS "users";

DROP TYPE IF EXISTS "ReturnStatus";
DROP TYPE IF EXISTS "NotificationType";
DROP TYPE IF EXISTS "EditRequestStatus";
DROP TYPE IF EXISTS "MovementType";
DROP TYPE IF EXISTS "InvoiceType";
DROP TYPE IF EXISTS "PaymentStatus";
DROP TYPE IF EXISTS "SaleStatus";
DROP TYPE IF EXISTS "SaleType";
DROP TYPE IF EXISTS "UserRole";
