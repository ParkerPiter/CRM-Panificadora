import { z } from 'zod';
import {
  INVOICE_TYPES,
  PAYMENT_STATUSES,
  RETURN_STATUSES,
  SALE_STATUSES,
  SALE_TYPES,
  USER_ROLES,
} from '../types/domain';

export const LoginSchema = z
  .object({
    identifier: z.string().min(1).max(150).optional(),
    email: z.string().min(1).max(150).optional(),
    username: z.string().min(1).max(50).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((data) => Boolean(data.identifier || data.email || data.username), {
    message: 'Must provide identifier, email, or username',
    path: ['identifier'],
  });

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(10),
});

export const LogoutSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

export const CreateUserSchema = z.object({
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().email().max(150),
  password: z.string().min(8).max(200),
  fullName: z.string().min(2).max(150),
  role: z.enum(USER_ROLES),
});

/** Clave nueva (cambio, restablecimiento y recuperación): 8+ caracteres con al menos una letra y un número. */
export const NewPasswordSchema = z
  .string()
  .min(8)
  .max(200)
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Password must contain at least one letter and one number',
  });

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: NewPasswordSchema,
  // Sesión que se conserva; las demás se cierran.
  refreshToken: z.string().min(10).optional(),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email().max(150),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  newPassword: NewPasswordSchema,
});

export const UpdateUserSchema = z
  .object({
    fullName: z.string().min(2).max(150).optional(),
    email: z.string().email().max(150).optional(),
    role: z.enum(USER_ROLES).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided',
  });

export const CreateCreditLevelSchema = z.object({
  code: z.string().min(2).max(30).regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().min(2).max(100),
  creditDays: z.number().int().min(0).max(365).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
});

export const UpdateCreditLevelSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  creditDays: z.number().int().min(0).max(365).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const CreateClientSchema = z.object({
  name: z.string().min(2).max(200),
  taxId: z.string().min(4).max(50),
  phone: z.string().min(6).max(50),
  address: z.string().min(4).max(500),
  creditLevelId: z.string().uuid().nullable().optional(),
  sellerId: z.string().uuid().optional(),
});

export const UpdateClientSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  taxId: z.string().min(4).max(50).optional(),
  phone: z.string().min(6).max(50).optional(),
  address: z.string().min(4).max(500).optional(),
  creditLevelId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const CreateProductSchema = z.object({
  sku: z.string().min(2).max(50),
  name: z.string().min(2).max(150),
  description: z.string().max(1000).nullable().optional(),
  unitPriceUsd: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).optional(),
  currentStock: z.number().nonnegative().optional(),
  minStockAlert: z.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});

export const UpdateProductSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  description: z.string().max(1000).nullable().optional(),
  unitPriceUsd: z.number().nonnegative().optional(),
  taxRate: z.number().min(0).max(100).optional(),
  minStockAlert: z.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});

export const LoadInventorySchema = z.object({
  productId: z.string().uuid(),
  quantityDelta: z.number().refine((v) => v !== 0, 'quantityDelta cannot be 0'),
  movementType: z.enum(['CARGA_INICIAL', 'REABASTECIMIENTO', 'AJUSTE_MANUAL']).optional(),
  notes: z.string().max(500).optional(),
});

export const SaleItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().positive(),
});

export const CreateSaleSchema = z.object({
  clientId: z.string().uuid(),
  saleType: z.enum(SALE_TYPES).default('REGULAR'),
  paymentProofUrl: z.string().min(1).max(2000).nullable().optional(),
  items: z.array(SaleItemInputSchema).min(1),
});

export const UpdateSaleSchema = z
  .object({
    saleType: z.enum(SALE_TYPES).optional(),
    paymentProofUrl: z.string().min(1).max(2000).nullable().optional(),
    items: z.array(SaleItemInputSchema).min(1).optional(),
  })
  .refine(
    (data) =>
      data.saleType !== undefined ||
      data.paymentProofUrl !== undefined ||
      data.items !== undefined,
    { message: 'At least one field must be provided to update the sale' }
  );

export const ApproveSaleSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']).default('APPROVE'),
  invoiceType: z.enum(INVOICE_TYPES).optional(),
});

export const ProofUrlSchema = z.object({
  paymentProofUrl: z.string().min(1).max(2000).optional(),
});

export const EditRequestSchema = z.object({
  reason: z.string().min(5).max(1000),
});

export const EditDecisionSchema = z.object({
  decision: z.enum(['APROBADA', 'DENEGADA']),
});

export const ExchangeRateOverrideSchema = z.object({
  usdToBs: z.number().positive(),
  sourceLabel: z.string().min(2).max(100).optional(),
});

export const CreateReturnSchema = z.object({
  saleId: z.string().uuid(),
  clientId: z.string().uuid(),
  reason: z.string().min(3).max(100).optional(),
  notes: z.string().max(1000).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().positive(),
        notes: z.string().max(500).optional(),
      })
    )
    .min(1),
});

export const SupportTicketSchema = z.object({
  title: z.string().min(3).max(200),
  message: z.string().min(5).max(3000),
});

export const SalesFilterQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  productId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  sellerId: z.string().uuid().optional(),
  status: z.enum(SALE_STATUSES).optional(),
  saleType: z.enum(SALE_TYPES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
});

export const ReturnsFilterQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(RETURN_STATUSES).optional(),
  clientId: z.string().uuid().optional(),
  sellerId: z.string().uuid().optional(),
});

export const UpdatePaymentAlertConfigSchema = z
  .object({
    daysThreshold: z.number().int().min(1).max(365).optional(),
    morningHour: z.number().int().min(0).max(11).optional(),
    eveningHour: z.number().int().min(12).max(23).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.daysThreshold !== undefined ||
      data.morningHour !== undefined ||
      data.eveningHour !== undefined ||
      data.isActive !== undefined,
    { message: 'At least one configuration field must be provided' }
  );

export const PendingPaymentAlertsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['desc', 'asc']).default('desc'),
  onlyExceeded: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const PushSubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({
    p256dh: z.string().min(10).max(255),
    auth: z.string().min(10).max(255),
  }),
  userAgent: z.string().max(255).optional(),
});

export const PushUnsubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
});
