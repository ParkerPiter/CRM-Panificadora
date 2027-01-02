-- Migration: 20261231000003_sale_decision_notifications (UP)
-- Avisos de venta confirmada, venta rechazada y entrega confirmada

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SALE_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SALE_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'DELIVERY_CONFIRMED';
