# Despliegue en Railway y CI/CD

Todo en Railway: tres servicios (PostgreSQL, `backend` y `frontend`) dentro de un mismo proyecto.
El navegador nunca llama al backend: solo lo hace el servidor de Next (acciones de servidor y rutas de PDF y
comprobantes). Por eso no hace falta CORS entre ambos ni separar el frontend en otra plataforma.

Docker y Kiri son solo para desarrollo local. Railway construye con los mismos `Dockerfile` de `backend/` y
`frontend/` (ya referenciados en sus `railway.json`); `docker-compose.yml` no se usa allí.

## 1. Flujo de trabajo

1. Se trabaja en `gab` (o ramas por tema) y se abre un pull request hacia `main`.
2. GitHub Actions ejecuta `.github/workflows/ci.yml`: jobs `backend`, `frontend` y `e2e` (Playwright).
3. Con los tres en verde se hace merge a `main`. Railway despliega `main` solo si el CI de ese commit pasó
   ("Wait for CI"). Si falla, no hay deploy.

## 2. GitHub (una sola vez)

1. Repositorio → **Settings → Branches → Add branch protection rule** para `main`:
   - Require a pull request before merging.
   - Require status checks to pass: `backend`, `frontend`, `e2e` (aparecen después de la primera ejecución del workflow).
2. Empuja `gab` y abre el pull request: el primer run crea los checks. Si el job `e2e` falla, descarga el artefacto
   `playwright-report` y mira los registros que imprime el paso final.

## 3. Railway (una sola vez)

1. **New Project → Deploy from GitHub repo** y elige este repositorio. Rama de despliegue: `main`.
2. **+ New → Database → Add PostgreSQL.**
3. **Servicio `backend`** (+ New → GitHub Repo → mismo repositorio):
   - Settings → Source → **Root Directory:** `backend`.
   - Settings → Source → activa **Wait for CI**.
   - Settings → Networking → **Generate Domain** (URL pública del backend; solo se usa para los enlaces de
     comprobantes y para pruebas manuales).
   - Variables:

     | Variable | Valor |
     |---|---|
     | `PORT` | `3001` |
     | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia al servicio de Postgres) |
     | `JWT_ACCESS_SECRET` | cadena aleatoria de 32+ caracteres (`openssl rand -hex 32`) |
     | `JWT_REFRESH_SECRET` | otra cadena aleatoria **distinta** de la anterior (hoy el backend no la usa para firmar, pero defínela igual) |
     | `APP_BASE_URL` | la URL pública del backend (paso anterior) |
     | `CORS_ORIGIN` | la URL pública del frontend |
     | `TZ` | `America/Caracas` (las alertas de pago usan la hora local del proceso) |
     | `SEED_DEFAULT_PASSWORD` | **contraseña inicial de todos los usuarios sembrados** (ver riesgos) |
     | `STORAGE_PROVIDER` | `local` con volumen, o `s3` (ver almacenamiento) |
     | `LOCAL_STORAGE_DIR` | `/app/storage` (si usas volumen) |
     | `ISSUER_*` | datos del emisor de la Nota de Despacho (ver `backend/.env.example`) |
     | `SMTP_*` | opcional: sin ellos el ticket queda guardado pero no sale el correo |
     | `FRONTEND_URL` | la URL pública del frontend (va en el enlace del correo «Olvidé mi contraseña») |
     | `RESEND_API_KEY`, `RESEND_FROM` | opcional: envío del correo de recuperación (ver sección 8) |
     | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | opcional: avisos push en el teléfono (ver sección 7). Sin ellas el push queda desactivado |

   - **Almacenamiento de comprobantes.** Las Notas de Despacho (PDF) viven en la base de datos, pero las capturas
     de pago son archivos. Opción simple: Settings → **Volumes → Add Volume** montado en `/app/storage` con
     `STORAGE_PROVIDER=local`. Si al subir una captura falla por permisos, agrega la variable
     `RAILWAY_RUN_UID=0`. Opción a futuro: bucket compatible con S3 (`STORAGE_PROVIDER=s3` y `S3_*`) y, en el
     frontend, `S3_PUBLIC_ORIGIN` con el origen del bucket.
   - El `Dockerfile` del backend ejecuta `prisma migrate deploy` y la semilla en cada arranque (la semilla no
     pisa datos existentes). El healthcheck `/health` ya está en `backend/railway.json`.
4. **Servicio `frontend`** (+ New → GitHub Repo → mismo repositorio):
   - Root Directory: `frontend`. Activa **Wait for CI**. Generate Domain.
   - Variables:

     | Variable | Valor |
     |---|---|
     | `API_URL` | `http://backend.railway.internal:3001` (red privada; el nombre es el del servicio de backend) |
     | `NEXT_PUBLIC_APP_URL` | la URL pública del frontend. **Se fija al compilar**: si la cambias, vuelve a desplegar |
     | `S3_PUBLIC_ORIGIN` | solo si usas S3 |

   - Railway pasa `NEXT_PUBLIC_APP_URL` al build como argumento (`ARG` del `Dockerfile`).
5. Vuelve al backend y completa `CORS_ORIGIN` y `APP_BASE_URL` con las URLs ya generadas; el servicio se redespliega.

## 4. Primer acceso y datos

- La semilla crea `superadmin`, `contabilidad`, los 4 vendedores reales y los 315 clientes, todos con la contraseña
  de `SEED_DEFAULT_PASSWORD`. **No cargues `backend/scripts/demo-data.mjs` en producción** (solo acepta `localhost`).
- Un solo servicio de backend (una réplica): el programador de alertas corre dentro del proceso y el límite de
  peticiones vive en memoria. `trust proxy` ya está activo para que el límite cuente la IP real.

## 5. Riesgos y brechas conocidas

- **Cambia las contraseñas sembradas antes de usar datos reales.** Todas las cuentas nacen con
  `SEED_DEFAULT_PASSWORD`. Cada persona puede cambiar la suya (menú de cuenta → «Cambiar contraseña»), y el
  Superadmin puede restablecer la de otra (clave temporal que se muestra una sola vez y obliga a cambiarla).
- Usuarios: el Superadmin puede editar (nombre, correo, rol), dar de baja y reactivar. Siempre debe quedar al
  menos un Superadmin activo. El cambio obligatorio de clave lo aplica el frontend; el backend no bloquea otras rutas.
- Los correos sembrados (`@panificadora-santacruz.local`) no existen: «Olvidé mi contraseña» solo sirve si el
  Superadmin los reemplaza por correos reales (botón Editar).
- Las horas de las alertas dependen de `TZ`; si no está definida, usan UTC.
- `JWT_*` y `SEED_DEFAULT_PASSWORD` tienen valores por defecto de desarrollo: nunca los dejes así en Railway.

## 6. Pruebas en local

```bash
# Backend (Kiri) con los datos de prueba y el frontend en localhost:3000
cd frontend
npm run test:e2e          # escritorio y móvil
npm run test:e2e:ui       # modo interactivo
```

Las pruebas leen `E2E_BASE_URL` (por defecto `http://localhost:3000`) y `E2E_API_URL` (por defecto
`http://localhost:3001`). Necesitan la semilla y `node backend/scripts/demo-data.mjs`. Como el frontend hace varias
llamadas por página, si repites la suite muchas veces seguidas puedes chocar con el límite de peticiones: levanta
el backend con `RATE_LIMIT_PER_MIN=2000 AUTH_RATE_LIMIT_PER_MIN=500` (el compose las pasa al contenedor).

## 7. App instalable (PWA) y avisos push

La web se puede instalar en el teléfono (Android: menú de cuenta → «Instalar app»; iPhone: Safari → Compartir →
«Añadir a pantalla de inicio»). Sin conexión muestra una pantalla de aviso; nunca guarda páginas con sesión.

Los avisos push son opcionales y necesitan **HTTPS** (Railway ya lo da):

1. Genera las claves una sola vez: `npx web-push generate-vapid-keys`.
2. En el servicio `backend` agrega `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` (y, si quieres, `VAPID_SUBJECT` con
   `mailto:tu-correo` o `https://...`; por defecto usa `SUPPORT_EMAIL`). **No cambies las claves después**: los
   teléfonos ya suscritos dejarían de recibir avisos y tendrían que volver a activarlos.
3. No hace falta tocar el frontend: pide la clave pública al backend cuando se activa el interruptor.
4. Cada persona activa los avisos desde el menú de cuenta («Activar avisos en este dispositivo»). En iPhone solo
   funcionan con la app añadida a la pantalla de inicio (iOS 16.4 o superior).
5. Cerrar sesión desactiva los avisos de ese dispositivo.

## 8. Correo de recuperación de contraseña (Resend)

«¿Olvidaste tu contraseña?» envía un enlace de un solo uso que vence en 60 minutos. El envío usa la API de
[Resend](https://resend.com):

1. Crea una cuenta en Resend y una API key.
2. En el servicio `backend`: `RESEND_API_KEY` y `FRONTEND_URL` (URL pública del frontend).
3. `RESEND_FROM`: por defecto usa el remitente de pruebas `onboarding@resend.dev`, que **solo entrega al correo
   dueño de la cuenta de Resend**. Para enviar a cualquier persona verifica un dominio en Resend y pon
   `RESEND_FROM="Panificadora Santa Cruz <avisos@tu-dominio.com>"`.
4. Sin `RESEND_API_KEY` el correo no sale. Fuera de producción el enlace queda escrito en el log del backend
   (útil para pruebas locales); en producción no se escribe.
5. **Tickets de soporte**: con `RESEND_API_KEY` también salen por Resend (si no, por SMTP) hacia `SUPPORT_EMAIL`,
   que por defecto es `gabriel.leal.n1@gmail.com`. Es la forma más simple de probar Resend desde la PWA:
   menú de cuenta → Soporte → enviar un ticket. La recuperación de contraseña va al correo del propio usuario
   (el Superadmin puede cambiarlo con «Editar»).

## 9. Avisos de venta por aprobar

Cuando un vendedor registra una venta (queda en «Por aprobar»), **Contabilidad y Superadmin** reciben el aviso
«Venta por aprobar» con enlace a la venta. Con la app abierta suena un tono corto y sale un mensaje (se consulta
cada 30 s; el sonido se silencia desde el menú de cuenta). Con la app cerrada llega el aviso del teléfono (necesita
`VAPID_*` y haber activado los avisos en ese dispositivo); el sonido de esa notificación es el del sistema, la web no
puede elegir un tono propio.

Al **confirmar** o **rechazar** una venta y al **confirmar una entrega** también hay aviso: a Contabilidad y Superadmin y
al vendedor dueño de la venta, sin avisar a quien hizo la acción. Tiempos: el aviso queda guardado en menos de 1 s; el
push llega ~1,5 s después (más lo que tarde Google/Apple); con la app abierta la campana lo muestra en un máximo de 30 s.
