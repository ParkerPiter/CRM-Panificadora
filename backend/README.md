# CRM Panificadora Santa Cruz — Backend API (v1.2 - MVP)

API REST modular en **Node.js + Express + TypeScript + PostgreSQL (Prisma)** siguiendo la documentación técnica y arquitectura del proyecto.

## Requisitos
- Node.js >= 20
- PostgreSQL 16 (incluido vía `docker-compose.yml` en la raíz del repositorio)

## Configuración Rápida

1. Levantar PostgreSQL:
   ```bash
   docker compose up -d
   ```
2. Instalar dependencias y generar el cliente Prisma:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma generate
   ```
3. Aplicar migraciones y cargar datos semilla:
   ```bash
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```
4. Iniciar servidor en desarrollo:
   ```bash
   npm run dev
   ```

## Scripts Disponibles
- `npm run dev` — Servidor con recarga automática (`tsx watch`)
- `npm run build` — Compila TypeScript a `dist/`
- `npm run typecheck` — Verificación estricta de tipos (`tsc --noEmit`)
- `npm test` — Ejecuta pruebas unitarias e integración API (`vitest`)
- `RUN_PG_INTEGRATION=true npm test` — Incluye smoke test directo contra PostgreSQL real

## Credenciales Semilla (`prisma/seed.ts`)
Contraseña por defecto (configurable con `SEED_DEFAULT_PASSWORD`): `Panificadora123!`
- `superadmin` (`SUPERADMIN`)
- `contabilidad` (`CONTABILIDAD`)
- `vendedor1` (`VENDEDOR`)
