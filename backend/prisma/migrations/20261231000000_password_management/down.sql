-- Migration: 20261231000000_password_management (DOWN)

DROP TABLE IF EXISTS "password_reset_tokens";
ALTER TABLE "users" DROP COLUMN IF EXISTS "must_change_password";
