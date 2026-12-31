-- Migration: 20261231000001_refresh_token_rotated_at
-- Marca cuándo un refresh token se cambió por rotación (ventana de gracia para peticiones simultáneas).

ALTER TABLE "refresh_tokens" ADD COLUMN "rotated_at" TIMESTAMPTZ(6);
