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

## Datos de prueba

Con el backend arriba y la semilla ya aplicada, desde la raíz del repositorio (requiere Node 20 o superior):

```bash
node backend/scripts/demo-data.mjs
```

Crea por la API ventas en distintos estados (aprobadas con Nota de despacho y Nota Fiscal, por aprobar, rechazada, con edición pendiente y aprobada), 2 devoluciones, un producto con stock bajo y un ticket. Usa los clientes y vendedores que crea la semilla, no agrega clientes. Se puede repetir sin duplicar y solo acepta un backend en `localhost`.

Usuarios (clave `Panificadora123!`): `superadmin`, `contabilidad` y los vendedores `alberto.santaella`, `emiro.garcia`, `leswi.sanchez` y `lucas.blanco`.

Las ventas quedan con la fecha del día. Las alertas de pago esperan 5 días: para probarlas se retrocede `payment_pending_records.generated_at` en la base. Para empezar de cero se borran los volúmenes (`docker compose --profile app down -v`, **elimina todos los datos**) y se vuelve a levantar y cargar.
