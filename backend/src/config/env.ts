import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  CORS_ORIGIN: z.string().default('*'),
  // Límites por IP y minuto. Las pruebas e2e los suben; en producción conviene dejar los valores por defecto.
  RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(200),
  AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(30),
  DATABASE_URL: z.string().min(1).default('postgresql://postgres:postgres@localhost:5432/crm_panificadora?schema=public'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-key-panificadora-santa-cruz'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-key-panificadora-santa-cruz'),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(14),
  EXCHANGE_RATE_API_URL: z.string().url().default('https://ve.dolarapi.com/v1/dolares/oficial'),
  EXCHANGE_RATE_FALLBACK_BS: z.coerce.number().positive().default(52.0),
  STORAGE_PROVIDER: z.enum(['local', 's3', 'cloudinary']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('./storage'),
  APP_BASE_URL: z.string().default('http://localhost:3001'),
  S3_BUCKET: z.string().default(''),
  S3_REGION: z.string().default('us-east-1'),
  S3_ENDPOINT: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
  SUPPORT_EMAIL: z.string().email().default('gabriel.leal.n1@gmail.com'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('noreply@panificadora-santacruz.local'),
  // Notificaciones push (opcionales). Sin claves el envío queda desactivado.
  // Se generan con: npx web-push generate-vapid-keys
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  // Contacto que ve el servicio de push (mailto: o https://). Si queda vacío se usa mailto:SUPPORT_EMAIL.
  VAPID_SUBJECT: z.string().default(''),
  // Correo de recuperación de contraseña por Resend (https://resend.com). Sin clave no se envía.
  RESEND_API_KEY: z.string().default(''),
  // Con el remitente de pruebas de Resend solo llega al correo dueño de la cuenta; verifica un dominio para el resto.
  RESEND_FROM: z.string().default('Panificadora Santa Cruz <onboarding@resend.dev>'),
  // URL pública del frontend: se usa en el enlace del correo de recuperación.
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  RETURN_WINDOW_DAYS: z.coerce.number().int().positive().default(5),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  ISSUER_NAME: z.string().default('PANIFICADORA SANTA CRUZ DE GAULA, C.A.'),
  ISSUER_RIF: z.string().default('J403442398'),
  ISSUER_ADDRESS_LINE1: z
    .string()
    .default('CALLE BOLIVAR ENTRE FRANCO Y CHURUGUARA LOCAL NRO 2'),
  ISSUER_ADDRESS_LINE2: z.string().default('SECTOR CREOLANDIA JUDIBANA FALCON'),
  ISSUER_PHONE: z.string().default('0412-4344914-0412-2450509'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  return EnvSchema.parse(raw);
}

export const env: AppEnv = loadEnv();
