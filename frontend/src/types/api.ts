/**
 * Formas de respuesta del backend (ver backend/prisma/schema.prisma y services/).
 * Los Decimal de Prisma llegan como string y las fechas como ISO string.
 */
export type UserRole = "SUPERADMIN" | "CONTABILIDAD" | "VENDEDOR";
export type SaleType = "REGULAR" | "ADICIONAL";
export type SaleStatus =
  | "PENDIENTE_APROBACION"
  | "EDICION_HABILITADA"
  | "APROBADA_NOTA_COMUN"
  | "APROBADA_NOTA_FISCAL"
  | "RECHAZADA";
export type PaymentStatus = "PAGADA" | "PENDIENTE_PAGO" | "VENCIDA";
export type InvoiceType = "NOTA_COMUN" | "NOTA_FISCAL";

export interface ApiUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  deletedAt: string | null;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiCreditLevel {
  id: string;
  code: string;
  name: string;
  creditDays: number | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ApiSellerRef = Pick<ApiUser, "id" | "fullName" | "username">;

export interface ApiClient {
  id: string;
  sellerId: string;
  name: string;
  taxId: string;
  phone: string;
  address: string;
  creditLevelId: string | null;
  hasCreditLevel: boolean;
  isActive: boolean;
  createdAt: string;
  creditLevel: ApiCreditLevel | null;
  seller: ApiSellerRef;
}

export interface ApiSaleListItem {
  id: string;
  saleCode: string;
  sellerId: string;
  clientId: string;
  saleType: SaleType;
  status: SaleStatus;
  creditCondition: string;
  totalUsd: string;
  totalBs: string | null;
  paymentStatus: PaymentStatus;
  hasReturn: boolean;
  createdAt: string;
  client: { id: string; name: string; taxId: string };
  seller: ApiSellerRef;
  invoice: { id: string; invoiceCode: string; invoiceType: InvoiceType; pdfUrl: string } | null;
}

export type MovementType =
  | "CARGA_INICIAL"
  | "REABASTECIMIENTO"
  | "VENTA_APROBADA"
  | "ADICIONAL_APROBADO"
  | "DEVOLUCION"
  | "AJUSTE_MANUAL"
  | "REVERSION";

export interface ApiProduct {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unitPriceUsd: string;
  taxRate: string;
  currentStock: string;
  minStockAlert: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** GET /api/inventory/realtime devuelve números, no strings. */
export interface ApiRealtimeStock {
  id: string;
  sku: string;
  name: string;
  unitPriceUsd: number;
  taxRate: number;
  currentStock: number;
  minStockAlert: number;
  isLowStock: boolean;
  updatedAt: string;
}

export interface ApiInventoryMovement {
  id: string;
  productId: string;
  movementType: MovementType;
  quantityDelta: string;
  previousStock: string;
  newStock: string;
  notes: string | null;
  createdAt: string;
  product: { id: string; sku: string; name: string };
  creator: { id: string; fullName: string; role: UserRole };
  referenceSale: { id: string; saleCode: string } | null;
  referenceReturn: { id: string; returnCode: string } | null;
}

/** GET /api/dashboard/summary */
export interface ApiDashboardSummary {
  date: string;
  exchangeRateBs: number;
  todaySales: { count: number; totalUsd: number; totalBs: number };
  topRequestedProducts: { productId: string; sku: string; name: string; totalQuantity: number; totalUsd: number }[];
  lowStockAlerts: { id: string; sku: string; name: string; currentStock: number; minStockAlert: number }[];
  operationalQueues: {
    pendingApprovalsCount: number;
    pendingEditRequestsCount: number;
    unreviewedReturnsCount: number;
    clientsWithoutCreditCount: number;
  };
}

/** GET /api/auth/me */
export type SessionUser = Pick<ApiUser, "id" | "username" | "email" | "fullName" | "role" | "mustChangePassword">;

export interface ApiSaleItem {
  id: string;
  productId: string;
  quantity: string;
  unitPriceUsd: string;
  taxRate: string;
  subtotalUsd: string;
  totalUsd: string;
  product: { id: string; sku: string; name: string };
}

export type EditRequestStatus = "PENDIENTE" | "APROBADA" | "DENEGADA";

export interface ApiEditRequest {
  id: string;
  saleId: string;
  reason: string;
  status: EditRequestStatus;
  reviewedAt: string | null;
  createdAt: string;
}

export interface ApiInvoice {
  id: string;
  invoiceCode: string;
  invoiceType: InvoiceType;
  exchangeRateBs: string;
  exchangeRateSource: string;
  subtotalBs: string;
  taxBs: string;
  totalBs: string;
  issuedAt: string;
}

export type ReturnStatus = "REGISTRADA" | "REVISADA_CONTABILIDAD";

/** GET /api/sales/:id */
export interface ApiSaleDetail extends Omit<ApiSaleListItem, "client" | "seller" | "invoice"> {
  subtotalUsd: string;
  taxUsd: string;
  subtotalBs: string | null;
  taxBs: string | null;
  exchangeRateBs: string | null;
  creditDays: number;
  dueDate: string | null;
  approvedAt: string | null;
  /** El backend lo fija al aprobar; confirmar la entrega lo sobrescribe. */
  deliveredAt: string | null;
  paymentProofUrl: string | null;
  client: Omit<ApiClient, "seller">;
  seller: ApiSellerRef;
  items: ApiSaleItem[];
  invoice: ApiInvoice | null;
  editRequests: ApiEditRequest[];
  returns: { id: string; returnCode: string; status: ReturnStatus; createdAt: string }[];
}

/** GET /api/clients/:id/return-eligible-sales */
export interface ApiEligibleSale {
  id: string;
  saleCode: string;
  createdAt: string;
  totalUsd: string;
  remainingReturnWindowDays: number;
  items: (ApiSaleItem & { alreadyReturnedQuantity: number; returnableQuantity: number })[];
}

export interface ApiReturn {
  id: string;
  returnCode: string;
  saleId: string;
  clientId: string;
  sellerId: string;
  reason: string;
  notes: string | null;
  status: ReturnStatus;
  createdAt: string;
  client: { id: string; name: string; taxId: string };
  seller: { id: string; fullName: string };
  sale: { id: string; saleCode: string };
  items: { id: string; productId: string; quantity: string; product: { id: string; sku: string; name: string } }[];
}

export type NotificationType =
  | "EDIT_REQUEST"
  | "EDIT_DECISION"
  | "LOW_STOCK"
  | "DEVOLUCION"
  | "CLIENT_NO_CREDIT"
  | "CLIENT_CREDIT_UPDATED"
  | "PAYMENT_OVERDUE"
  | "SALE_PENDING"
  | "SALE_APPROVED"
  | "SALE_REJECTED"
  | "DELIVERY_CONFIRMED";

export interface ApiNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ApiExchangeRate {
  rateDate: string;
  usdToBs: number;
  sourceApi: string;
}

/** GET /api/sales/daily-by-seller (el día se cuenta en UTC). */
export interface ApiDailySales {
  date: string;
  sellers: {
    seller: ApiSellerRef;
    totalSalesCount: number;
    totalUsd: number;
    totalBs: number;
    clientsServed: { id: string; name: string; taxId: string }[];
    sales: Omit<ApiSaleListItem, "invoice">[];
  }[];
}

/** GET/PATCH /api/payment-alerts/config: la única alerta de pago pendiente. */
export interface ApiPaymentAlertConfig {
  daysThreshold: number;
  morningHour: number;
  eveningHour: number;
  isActive: boolean;
}

export type PaymentAlertStatus = "PENDIENTE" | "ALERTADA";

/** GET /api/payment-alerts/pending */
export interface ApiPendingPayment {
  id: string;
  saleId: string;
  saleCode: string;
  saleStatus: SaleStatus;
  paymentStatus: PaymentStatus;
  alertStatus: PaymentAlertStatus;
  creditCondition: string;
  creditDays: number;
  totalUsd: number;
  client: { id: string; name: string; taxId: string; phone: string };
  seller: { id: string; fullName: string; username: string };
  generatedAt: string;
  lastAlertedAt: string | null;
  pendingDays: number;
  exceedsThreshold: boolean;
}

/** GET /api/dashboard/clients-summary */
export interface ApiClientsSummary {
  kpis: {
    totalActiveClients: number;
    soloFacturaFiscal: number;
    soloNotaDespacho: number;
    ambosDocumentos: number;
    sinDefinir: number;
  };
  paymentConditions: string[];
  crossTab: {
    rows: {
      modalidad: string;
      byPaymentCondition: Record<string, number>;
      totalClients: number;
      participationPct: number;
    }[];
  };
  bySeller: {
    sellerId: string;
    sellerName: string;
    totalClients: number;
    facturaFiscal: number;
    notaDespacho: number;
    ambos: number;
    pendiente: number;
  }[];
}
