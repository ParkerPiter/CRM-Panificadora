# Frontend — CRM Panificadora Santa Cruz

Next.js 16 (App Router). Necesita el backend de `../backend` en marcha: no hay datos de prueba en el frontend.

## Levantar con Docker

Desde la raíz del repositorio, con Docker abierto.

**Todo** (Postgres, backend y frontend en http://localhost:3000):

```bash
docker compose --profile app up -d --build
docker compose --profile app logs -f      # ver el registro
docker compose --profile app stop         # detener (los datos se conservan)
```

Si el puerto 3000 está ocupado (por ejemplo, por `npm run dev`): `FRONTEND_PORT=3200 docker compose --profile app up -d`.

**Solo Postgres y backend**, para desarrollar el frontend en local con recarga automática:

```bash
docker compose --profile backend up -d --build   # backend en http://localhost:3001
cd frontend && npm install && npm run dev
```

Al arrancar, el backend aplica las migraciones y crea los usuarios y productos iniciales que falten.
Después de cambiar código, repite el comando con `--build`. Para empezar con la base vacía:
`docker compose --profile app down -v` (borra los datos y los archivos subidos).

El contenedor del frontend corre en modo producción y sus cookies son `Secure`: funciona en
`http://localhost`, pero para entrar desde otro equipo o un teléfono hace falta HTTPS.

## Levantar en local

Backend (una vez):

```bash
docker compose up -d                 # Postgres, desde la raíz del repositorio
cd backend
npm install
cp .env.example .env
npm run prisma:migrate:deploy
npm run prisma:seed
npm run dev                          # http://localhost:3001
```

Frontend:

```bash
cd frontend
npm install
npm run dev                          # http://localhost:3000
```

Variables opcionales en `.env.local` (ver `.env.example`): `API_URL` y `S3_PUBLIC_ORIGIN`.

El seed crea los usuarios `superadmin`, `contabilidad` y `vendedor1`; la contraseña inicial está en
`backend/prisma/seed.ts`. No crea clientes: regístralos desde Cartera.

## Comprobaciones

```bash
npm run build && npx tsc --noEmit
node --experimental-strip-types src/lib/money.check.mjs
```
