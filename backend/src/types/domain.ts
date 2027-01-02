export const USER_ROLES = ['SUPERADMIN', 'CONTABILIDAD', 'VENDEDOR'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SALE_TYPES = ['REGULAR', 'ADICIONAL'] as const;
export type SaleType = (typeof SALE_TYPES)[number];

export const SALE_STATUSES = [
  'PENDIENTE_APROBACION',
  'EDICION_HABILITADA',
  'APROBADA_NOTA_COMUN',
  'APROBADA_NOTA_FISCAL',
  'RECHAZADA',
] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export const PAYMENT_STATUSES = ['PAGADA', 'PENDIENTE_PAGO', 'VENCIDA'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INVOICE_TYPES = ['NOTA_COMUN', 'NOTA_FISCAL'] as const;
export type InvoiceType = (typeof INVOICE_TYPES)[number];

export const MOVEMENT_TYPES = [
  'CARGA_INICIAL',
  'REABASTECIMIENTO',
  'VENTA_APROBADA',
  'ADICIONAL_APROBADO',
  'DEVOLUCION',
  'AJUSTE_MANUAL',
  'REVERSION',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const EDIT_REQUEST_STATUSES = ['PENDIENTE', 'APROBADA', 'DENEGADA'] as const;
export type EditRequestStatus = (typeof EDIT_REQUEST_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'EDIT_REQUEST',
  'EDIT_DECISION',
  'LOW_STOCK',
  'DEVOLUCION',
  'CLIENT_NO_CREDIT',
  'CLIENT_CREDIT_UPDATED',
  'PAYMENT_OVERDUE',
  'SALE_PENDING',
  'SALE_APPROVED',
  'SALE_REJECTED',
  'DELIVERY_CONFIRMED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const PAYMENT_ALERT_STATUSES = [
  'PENDIENTE',
  'ALERTADA',
  'PAGADA',
  'CANCELADA',
] as const;
export type PaymentAlertStatus = (typeof PAYMENT_ALERT_STATUSES)[number];

export const RETURN_STATUSES = ['REGISTRADA', 'REVISADA_CONTABILIDAD'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface JwtAccessPayload {
  sub: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  type: 'access';
}
