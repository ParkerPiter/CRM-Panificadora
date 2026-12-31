-- Migration: 20261231000002_sale_pending_notification (DOWN)
-- Postgres no permite quitar un valor de un enum; se limpian los avisos y el valor queda sin uso.

DELETE FROM "notifications" WHERE "type" = 'SALE_PENDING';
