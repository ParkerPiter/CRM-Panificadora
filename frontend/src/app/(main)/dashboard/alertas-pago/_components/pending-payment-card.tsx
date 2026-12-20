import Link from "next/link";

import { PaymentStatusBadge } from "@/components/sales/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/lib/format";
import type { ApiPendingPayment } from "@/types/api";

export function PendingPaymentCard({ payment }: { payment: ApiPendingPayment }) {
  const days = payment.pendingDays;

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{payment.client.name}</p>
        <p className="text-muted-foreground break-words">
          {payment.saleCode} · {payment.seller.fullName}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={payment.exceedsThreshold ? "destructive" : "secondary"}>
          {days} {days === 1 ? "día" : "días"} sin pagar
        </Badge>
        {payment.alertStatus === "ALERTADA" && <Badge variant="outline">Avisado</Badge>}
        <PaymentStatusBadge status={payment.paymentStatus} />
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="tabular-nums">{formatUsd(String(payment.totalUsd))}</span>
        <Button asChild size="sm" variant="outline">
          <Link href={`/dashboard/ventas/${payment.saleId}`} aria-label={`Ver venta ${payment.saleCode}`}>
            Ver
          </Link>
        </Button>
      </div>
    </li>
  );
}
