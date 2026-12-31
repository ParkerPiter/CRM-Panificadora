-- Migration: 20261231000002_sale_pending_notification (UP)
-- Aviso a Contabilidad y Superadmin cuando se crea una venta por aprobar

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SALE_PENDING';
