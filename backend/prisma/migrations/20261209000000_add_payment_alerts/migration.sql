-- Migration: 20261209000000_add_payment_alerts (UP)
-- Adds editable payment alert configuration and per-order pending payment tracking

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_OVERDUE';

CREATE TYPE "PaymentAlertStatus" AS ENUM ('PENDIENTE', 'ALERTADA', 'PAGADA', 'CANCELADA');

CREATE TABLE "payment_alert_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(50) NOT NULL,
  "days_threshold" INTEGER NOT NULL DEFAULT 5,
  "morning_hour" INTEGER NOT NULL DEFAULT 7,
  "evening_hour" INTEGER NOT NULL DEFAULT 20,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_by" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_alert_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_alert_configs_days_check" CHECK ("days_threshold" >= 1),
  CONSTRAINT "payment_alert_configs_morning_check" CHECK ("morning_hour" >= 0 AND "morning_hour" <= 11),
  CONSTRAINT "payment_alert_configs_evening_check" CHECK ("evening_hour" >= 12 AND "evening_hour" <= 23),
  CONSTRAINT "payment_alert_configs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payment_alert_configs_code_key" ON "payment_alert_configs" ("code");

CREATE TABLE "payment_pending_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sale_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "seller_id" UUID NOT NULL,
  "status" "PaymentAlertStatus" NOT NULL DEFAULT 'PENDIENTE',
  "generated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_alerted_at" TIMESTAMPTZ(6),
  "resolved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_pending_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_pending_records_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "payment_pending_records_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_pending_records_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payment_pending_records_sale_id_key" ON "payment_pending_records" ("sale_id");
CREATE INDEX "payment_pending_records_status_generated_at_idx" ON "payment_pending_records" ("status", "generated_at" ASC);
CREATE INDEX "payment_pending_records_client_id_idx" ON "payment_pending_records" ("client_id");
CREATE INDEX "payment_pending_records_seller_id_idx" ON "payment_pending_records" ("seller_id");
