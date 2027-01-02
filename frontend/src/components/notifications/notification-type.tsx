import { Banknote, CheckCircle2, Truck, XCircle, CircleDollarSign, ClipboardCheck, ClipboardEdit, PackageMinus, ShoppingCart, Undo2, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { NotificationType } from "@/types/api";

interface TypeMeta {
  label: string;
  icon: LucideIcon;
}

export const NOTIFICATION_TYPE_META: Record<NotificationType, TypeMeta> = {
  EDIT_REQUEST: { label: "Solicitud de edición", icon: ClipboardEdit },
  EDIT_DECISION: { label: "Edición respondida", icon: ClipboardCheck },
  LOW_STOCK: { label: "Stock bajo", icon: PackageMinus },
  DEVOLUCION: { label: "Devolución", icon: Undo2 },
  CLIENT_NO_CREDIT: { label: "Cliente sin crédito", icon: CircleDollarSign },
  CLIENT_CREDIT_UPDATED: { label: "Crédito actualizado", icon: CircleDollarSign },
  PAYMENT_OVERDUE: { label: "Pago pendiente", icon: Banknote },
  SALE_PENDING: { label: "Venta por aprobar", icon: ShoppingCart },
  SALE_APPROVED: { label: "Venta confirmada", icon: CheckCircle2 },
  SALE_REJECTED: { label: "Venta rechazada", icon: XCircle },
  DELIVERY_CONFIRMED: { label: "Entrega confirmada", icon: Truck },
};

export function NotificationTypeBadge({ type }: { type: NotificationType }) {
  // Un tipo que el backend agregue después no debe tumbar la lista.
  const meta = NOTIFICATION_TYPE_META[type] ?? { label: "Aviso", icon: ClipboardCheck };
  const Icon = meta.icon;
  return (
    <Badge variant="outline" className="gap-1 font-normal">
      <Icon className="size-3" aria-hidden="true" />
      {meta.label}
    </Badge>
  );
}
