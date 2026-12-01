-- Migration: 20261201000000_init (UP)
-- Initial schema for CRM Panificadora Santa Cruz (MVP v1.2)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE "UserRole" AS ENUM ('SUPERADMIN', 'CONTABILIDAD', 'VENDEDOR');
CREATE TYPE "SaleType" AS ENUM ('REGULAR', 'ADICIONAL');
CREATE TYPE "SaleStatus" AS ENUM (
  'PENDIENTE_APROBACION',
  'EDICION_HABILITADA',
  'APROBADA_NOTA_COMUN',
  'APROBADA_NOTA_FISCAL',
  'RECHAZADA'
);
CREATE TYPE "PaymentStatus" AS ENUM ('PAGADA', 'PENDIENTE_PAGO', 'VENCIDA');
CREATE TYPE "InvoiceType" AS ENUM ('NOTA_COMUN', 'NOTA_FISCAL');
CREATE TYPE "MovementType" AS ENUM (
  'CARGA_INICIAL',
  'REABASTECIMIENTO',
  'VENTA_APROBADA',
  'ADICIONAL_APROBADO',
  'DEVOLUCION',
  'AJUSTE_MANUAL',
  'REVERSION'
);
CREATE TYPE "EditRequestStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'DENEGADA');
CREATE TYPE "NotificationType" AS ENUM (
  'EDIT_REQUEST',
  'EDIT_DECISION',
  'LOW_STOCK',
  'DEVOLUCION',
  'CLIENT_NO_CREDIT',
  'CLIENT_CREDIT_UPDATED'
);
CREATE TYPE "ReturnStatus" AS ENUM ('REGISTRADA', 'REVISADA_CONTABILIDAD');

-- 1. users
CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "username" VARCHAR(50) NOT NULL,
  "email" VARCHAR(150) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "full_name" VARCHAR(150) NOT NULL,
  "role" "UserRole" NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "deleted_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_username_key" ON "users" ("username");
CREATE UNIQUE INDEX "users_email_key" ON "users" ("email");
CREATE INDEX "users_role_is_active_idx" ON "users" ("role", "is_active") WHERE "deleted_at" IS NULL;

-- 2. refresh_tokens
CREATE TABLE "refresh_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "token_hash" VARCHAR(255) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "revoked_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" ("user_id");
CREATE INDEX "refresh_tokens_token_hash_idx" ON "refresh_tokens" ("token_hash");

-- 3. credit_levels
CREATE TABLE "credit_levels" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(30) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "credit_days" INTEGER,
  "description" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_levels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "credit_levels_days_check" CHECK ("credit_days" IS NULL OR "credit_days" >= 0)
);
CREATE UNIQUE INDEX "credit_levels_code_key" ON "credit_levels" ("code");

-- 4. clients
CREATE TABLE "clients" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "seller_id" UUID NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "tax_id" VARCHAR(50) NOT NULL,
  "phone" VARCHAR(50) NOT NULL,
  "address" TEXT NOT NULL,
  "credit_level_id" UUID,
  "has_credit_level" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "deleted_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clients_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clients_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "clients_credit_level_id_fkey" FOREIGN KEY ("credit_level_id") REFERENCES "credit_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "clients_seller_id_idx" ON "clients" ("seller_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "clients_credit_level_id_idx" ON "clients" ("credit_level_id");
CREATE INDEX "clients_has_credit_level_idx" ON "clients" ("has_credit_level");

-- 5. products
CREATE TABLE "products" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sku" VARCHAR(50) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "description" TEXT,
  "unit_price_usd" NUMERIC(10, 4) NOT NULL,
  "tax_rate" NUMERIC(5, 2) NOT NULL DEFAULT 16.00,
  "current_stock" NUMERIC(10, 2) NOT NULL DEFAULT 0,
  "min_stock_alert" NUMERIC(10, 2) NOT NULL DEFAULT 10,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "deleted_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "products_price_check" CHECK ("unit_price_usd" >= 0),
  CONSTRAINT "products_tax_check" CHECK ("tax_rate" >= 0),
  CONSTRAINT "products_stock_check" CHECK ("current_stock" >= 0)
);
CREATE UNIQUE INDEX "products_sku_key" ON "products" ("sku");
CREATE INDEX "products_is_active_idx" ON "products" ("is_active") WHERE "deleted_at" IS NULL;

-- 6. sales
CREATE TABLE "sales" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sale_code" VARCHAR(50) NOT NULL,
  "seller_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "sale_type" "SaleType" NOT NULL,
  "status" "SaleStatus" NOT NULL DEFAULT 'PENDIENTE_APROBACION',
  "payment_proof_url" TEXT,
  "credit_condition" VARCHAR(50) NOT NULL,
  "subtotal_usd" NUMERIC(12, 2) NOT NULL,
  "tax_usd" NUMERIC(12, 2) NOT NULL,
  "total_usd" NUMERIC(12, 2) NOT NULL,
  "exchange_rate_bs" NUMERIC(10, 4),
  "subtotal_bs" NUMERIC(14, 2),
  "tax_bs" NUMERIC(14, 2),
  "total_bs" NUMERIC(14, 2),
  "approved_by" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "delivered_at" TIMESTAMPTZ(6),
  "has_return" BOOLEAN NOT NULL DEFAULT false,
  "credit_level_id" UUID,
  "credit_days" INTEGER NOT NULL DEFAULT 0,
  "due_date" DATE,
  "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDIENTE_PAGO',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sales_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sales_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "sales_credit_level_id_fkey" FOREIGN KEY ("credit_level_id") REFERENCES "credit_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "sales_sale_code_key" ON "sales" ("sale_code");
CREATE INDEX "sales_status_created_at_idx" ON "sales" ("status", "created_at" DESC);
CREATE INDEX "sales_seller_id_created_at_idx" ON "sales" ("seller_id", "created_at" DESC);
CREATE INDEX "sales_client_id_delivered_at_idx" ON "sales" ("client_id", "delivered_at" DESC);
CREATE INDEX "sales_approved_by_idx" ON "sales" ("approved_by");

-- 7. sale_items
CREATE TABLE "sale_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sale_id" UUID NOT NULL,
  "product_id" UUID NOT NULL,
  "quantity" NUMERIC(10, 2) NOT NULL,
  "unit_price_usd" NUMERIC(10, 4) NOT NULL,
  "tax_rate" NUMERIC(5, 2) NOT NULL,
  "subtotal_usd" NUMERIC(12, 2) NOT NULL,
  "total_usd" NUMERIC(12, 2) NOT NULL,
  CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_items_quantity_check" CHECK ("quantity" > 0),
  CONSTRAINT "sale_items_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sale_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "sale_items_sale_id_idx" ON "sale_items" ("sale_id");
CREATE INDEX "sale_items_product_id_idx" ON "sale_items" ("product_id");

-- 8. invoices
CREATE TABLE "invoices" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sale_id" UUID NOT NULL,
  "invoice_code" VARCHAR(50) NOT NULL,
  "invoice_type" "InvoiceType" NOT NULL,
  "exchange_rate_bs" NUMERIC(10, 4) NOT NULL,
  "exchange_rate_source" VARCHAR(100) NOT NULL,
  "subtotal_bs" NUMERIC(14, 2) NOT NULL,
  "tax_bs" NUMERIC(14, 2) NOT NULL,
  "total_bs" NUMERIC(14, 2) NOT NULL,
  "credit_condition" VARCHAR(50) NOT NULL,
  "pdf_url" TEXT NOT NULL,
  "issued_by" UUID NOT NULL,
  "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "credit_days" INTEGER NOT NULL DEFAULT 0,
  "due_date" DATE,
  CONSTRAINT "invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoices_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "invoices_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "invoices_sale_id_key" ON "invoices" ("sale_id");
CREATE UNIQUE INDEX "invoices_invoice_code_key" ON "invoices" ("invoice_code");
CREATE INDEX "invoices_issued_by_idx" ON "invoices" ("issued_by");
CREATE INDEX "invoices_issued_at_idx" ON "invoices" ("issued_at" DESC);

-- 9. returns
CREATE TABLE "returns" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "return_code" VARCHAR(50) NOT NULL,
  "sale_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "seller_id" UUID NOT NULL,
  "tag" VARCHAR(30) NOT NULL DEFAULT 'DEVOLUCION',
  "reason" VARCHAR(100) NOT NULL DEFAULT 'CAMBIO_POR_FRESCURA',
  "notes" TEXT,
  "status" "ReturnStatus" NOT NULL DEFAULT 'REGISTRADA',
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "returns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "returns_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "returns_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "returns_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "returns_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "returns_return_code_key" ON "returns" ("return_code");
CREATE INDEX "returns_sale_id_idx" ON "returns" ("sale_id");
CREATE INDEX "returns_client_id_idx" ON "returns" ("client_id");
CREATE INDEX "returns_seller_id_created_at_idx" ON "returns" ("seller_id", "created_at" DESC);
CREATE INDEX "returns_status_idx" ON "returns" ("status");

-- 10. return_items
CREATE TABLE "return_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "return_id" UUID NOT NULL,
  "product_id" UUID NOT NULL,
  "quantity" NUMERIC(10, 2) NOT NULL,
  "notes" TEXT,
  CONSTRAINT "return_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "return_items_quantity_check" CHECK ("quantity" > 0),
  CONSTRAINT "return_items_return_id_fkey" FOREIGN KEY ("return_id") REFERENCES "returns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "return_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "return_items_return_id_idx" ON "return_items" ("return_id");
CREATE INDEX "return_items_product_id_idx" ON "return_items" ("product_id");

-- 11. inventory_movements
CREATE TABLE "inventory_movements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "product_id" UUID NOT NULL,
  "movement_type" "MovementType" NOT NULL,
  "quantity_delta" NUMERIC(10, 2) NOT NULL,
  "previous_stock" NUMERIC(10, 2) NOT NULL,
  "new_stock" NUMERIC(10, 2) NOT NULL,
  "reference_sale_id" UUID,
  "reference_return_id" UUID,
  "created_by" UUID NOT NULL,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_movements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_reference_sale_id_fkey" FOREIGN KEY ("reference_sale_id") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_reference_return_id_fkey" FOREIGN KEY ("reference_return_id") REFERENCES "returns"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "inventory_movements_product_id_created_at_idx" ON "inventory_movements" ("product_id", "created_at" DESC);
CREATE INDEX "inventory_movements_reference_sale_id_idx" ON "inventory_movements" ("reference_sale_id");
CREATE INDEX "inventory_movements_reference_return_id_idx" ON "inventory_movements" ("reference_return_id");
CREATE INDEX "inventory_movements_created_by_idx" ON "inventory_movements" ("created_by");

-- 12. edit_requests
CREATE TABLE "edit_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sale_id" UUID NOT NULL,
  "requested_by" UUID NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "EditRequestStatus" NOT NULL DEFAULT 'PENDIENTE',
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "edit_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "edit_requests_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "edit_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "edit_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "edit_requests_sale_id_idx" ON "edit_requests" ("sale_id");
CREATE INDEX "edit_requests_requested_by_idx" ON "edit_requests" ("requested_by");
CREATE INDEX "edit_requests_status_idx" ON "edit_requests" ("status");

-- 13. notifications
CREATE TABLE "notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "recipient_id" UUID NOT NULL,
  "type" "NotificationType" NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "message" TEXT NOT NULL,
  "reference_id" UUID,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "notifications_recipient_is_read_created_at_idx" ON "notifications" ("recipient_id", "is_read", "created_at" DESC);

-- 14. exchange_rates
CREATE TABLE "exchange_rates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "rate_date" DATE NOT NULL,
  "usd_to_bs" NUMERIC(10, 4) NOT NULL,
  "source_api" VARCHAR(100) NOT NULL,
  "fetched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "exchange_rates_positive_check" CHECK ("usd_to_bs" > 0)
);
CREATE UNIQUE INDEX "exchange_rates_rate_date_key" ON "exchange_rates" ("rate_date");

-- 15. support_tickets
CREATE TABLE "support_tickets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "message" TEXT NOT NULL,
  "email_sent" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "support_tickets_user_id_idx" ON "support_tickets" ("user_id");
