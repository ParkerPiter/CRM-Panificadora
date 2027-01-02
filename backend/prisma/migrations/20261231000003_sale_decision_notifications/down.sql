-- Migration: 20261231000003_sale_decision_notifications (DOWN)
-- Postgres no permite quitar valores de un enum; se limpian los avisos y los valores quedan sin uso.

DELETE FROM "notifications" WHERE "type" IN ('SALE_APPROVED', 'SALE_REJECTED', 'DELIVERY_CONFIRMED');
