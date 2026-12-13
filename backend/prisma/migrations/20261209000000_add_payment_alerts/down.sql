-- Migration: 20261209000000_add_payment_alerts (DOWN)

DROP TABLE IF EXISTS "payment_pending_records";
DROP TABLE IF EXISTS "payment_alert_configs";
DROP TYPE IF EXISTS "PaymentAlertStatus";
