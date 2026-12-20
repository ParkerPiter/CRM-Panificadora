import { Badge } from "@/components/ui/badge";
import type { PaymentStatus, SaleStatus } from "@/types/api";

const GREEN = "border-green-700/25 text-green-700 dark:border-green-300/25 dark:text-green-300";
const YELLOW = "border-yellow-700/25 text-yellow-700 dark:border-yellow-300/25 dark:text-yellow-300";
const RED = "border-red-700/25 text-red-700 dark:border-red-300/25 dark:text-red-300";

export const SALE_STATUS_META: Record<SaleStatus, { label: string; className: string }> = {
  PENDIENTE_APROBACION: { label: "Por aprobar", className: YELLOW },
  EDICION_HABILITADA: { label: "En edición", className: YELLOW },
  APROBADA_NOTA_COMUN: { label: "Nota de despacho", className: GREEN },
  APROBADA_NOTA_FISCAL: { label: "Nota fiscal", className: GREEN },
  RECHAZADA: { label: "Rechazada", className: RED },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; className: string }> = {
  PAGADA: { label: "Pagada", className: GREEN },
  PENDIENTE_PAGO: { label: "Pendiente de pago", className: YELLOW },
  VENCIDA: { label: "Vencida", className: RED },
};

function StatusBadge({ label, className }: { label: string; className: string }) {
  return (
    <Badge variant="outline" className={className}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}

export const SaleStatusBadge = ({ status }: { status: SaleStatus }) => <StatusBadge {...SALE_STATUS_META[status]} />;

export const PaymentStatusBadge = ({ status }: { status: PaymentStatus }) => (
  <StatusBadge {...PAYMENT_STATUS_META[status]} />
);
