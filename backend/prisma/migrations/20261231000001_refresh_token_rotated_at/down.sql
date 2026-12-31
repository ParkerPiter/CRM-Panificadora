-- Migration: 20261231000001_refresh_token_rotated_at (DOWN)

ALTER TABLE "refresh_tokens" DROP COLUMN IF EXISTS "rotated_at";
