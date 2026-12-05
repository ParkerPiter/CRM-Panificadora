import type { Metadata } from "next";
import Link from "next/link";

import { ArrowLeft, FileText, Paperclip, Pencil } from "lucide-react";

import { PaymentStatusBadge, SaleStatusBadge } from "@/components/sales/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatBs, formatDate, formatUsd, formatUsdPrice } from "@/lib/format";
import { totalInBs } from "@/lib/money";
import { hasProof, PENDING_PROOF } from "@/lib/proof";
import { canResubmit, pendingEditRequest } from "@/lib/sale-state";
import { getTodayRate } from "@/server/data/exchange-rate";
import { requireAccess } from "@/server/session";
import type { EditRequestStatus } from "@/types/api";

import { EditDecisionButtons } from "../_components/edit-decision-buttons";
import { ExchangeRateDialog } from "../_components/exchange-rate-dialog";
import { ApprovalPanel } from "./_components/approval-panel";
import { EditRequestDialog } from "./_components/edit-request-dialog";
import { ProofUpload } from "./_components/proof-upload";
import { getSaleOr404 } from "./get-sale-or-404";

export const metadata: Metadata = { title: "Detalle de venta | Panificadora Santa Cruz" };

const EDIT_LABELS: Record<EditRequestStatus, string> = {
  PENDIENTE: "Pendiente",
  APROBADA: "Aprobada",
  DENEGADA: "Denegada",
};

// El vencimiento es una fecha sin hora: se formatea en UTC para que no retroceda un día.
const dueDateFormatter = new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "UTC" });

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 sm:flex-col sm:gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words sm:text-left">{children}</dd>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireAccess("/dashboard/ventas/[id]");
  const { id } = await params;
  const sale = await getSaleOr404(id);

  const isSeller = user.role === "VENDEDOR";
  const canApprove = user.role !== "VENDEDOR";
  const canSell = user.role !== "CONTABILIDAD";
  const pending = pendingEditRequest(sale);
  const awaitingApproval = sale.status === "PENDIENTE_APROBACION";
  const proofLoaded = hasProof(sale.paymentProofUrl);
  const rate = canApprove && awaitingApproval ? await getTodayRate() : null;
  const bsPreview =
    rate &&
    totalInBs(
      sale.items.map((item) => ({ subtotalUsd: Number(item.subtotalUsd), taxRate: Number(item.taxRate) })),
      rate.usdToBs,
    );
  const showUpload = canSell && sale.status !== "RECHAZADA" && (!proofLoaded || awaitingApproval);
  const home = user.role === "CONTABILIDAD" ? "/dashboard/facturacion" : "/dashboard/ventas";

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-xl break-words">{sale.saleCode}</CardTitle>
        <CardDescription>
          {sale.saleType === "ADICIONAL" ? "Adicional" : "Venta regular"} · {formatDate(sale.createdAt)}
        </CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link href={home}>
              <ArrowLeft />
              Volver
            </Link>
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 text-sm">
        <div className="flex flex-wrap gap-2">
          <PaymentStatusBadge status={sale.paymentStatus} />
          <SaleStatusBadge status={sale.status} />
        </div>

        <dl className="grid gap-2 sm:grid-cols-3 sm:gap-4">
          <Detail label="Cliente">
            {sale.client.name}
            <span className="text-muted-foreground block">{sale.client.taxId}</span>
          </Detail>
          <Detail label="Vendedor">{sale.seller.fullName}</Detail>
          <Detail label="Condición">
            {sale.creditDays > 0 ? `Crédito a ${sale.creditDays} días` : "Contado"}
            {sale.dueDate && (
              <span className="text-muted-foreground block">
                Vence {dueDateFormatter.format(new Date(sale.dueDate))}
              </span>
            )}
          </Detail>
        </dl>

        <ul className="divide-y rounded-lg border">
          {sale.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 p-3">
              <span className="min-w-0">
                {item.product.name}
                <span className="text-muted-foreground block">
                  {Number(item.quantity)} × {formatUsdPrice(item.unitPriceUsd)}
                  {Number(item.taxRate) > 0 ? ` · IVA ${Number(item.taxRate)}%` : " · exento"}
                </span>
              </span>
              <span className="tabular-nums">{formatUsd(item.subtotalUsd)}</span>
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-1 tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>{formatUsd(sale.subtotalUsd)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">IVA</dt>
            <dd>{formatUsd(sale.taxUsd)}</dd>
          </div>
          <div className="flex justify-between text-base font-medium">
            <dt>Total</dt>
            <dd>{formatUsd(sale.totalUsd)}</dd>
          </div>
          {sale.totalBs && (
            <div className="text-muted-foreground flex justify-between gap-2">
              <dt>En bolívares (tasa {Number(sale.exchangeRateBs)})</dt>
              <dd>{formatBs(sale.totalBs)}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap gap-2">
          {proofLoaded && (
            <Button asChild variant="outline">
              <a href={`/dashboard/ventas/${sale.id}/comprobante`} target="_blank" rel="noreferrer">
                <Paperclip />
                Ver comprobante
              </a>
            </Button>
          )}
          {sale.invoice && (
            <Button asChild variant="outline">
              <a href={`/dashboard/ventas/${sale.id}/factura`} target="_blank" rel="noreferrer">
                <FileText />
                PDF {sale.invoice.invoiceCode}
              </a>
            </Button>
          )}
        </div>
        {!proofLoaded && (
          <p className="text-muted-foreground">
            {sale.paymentProofUrl === PENDING_PROOF
              ? "El comprobante no llegó a subirse."
              : "Sin comprobante de pago."}
          </p>
        )}
        {showUpload && <ProofUpload saleId={sale.id} replace={proofLoaded} />}

        {canApprove && rate && (
          <>
            <Separator />
            <section className="flex flex-col gap-3" aria-labelledby="approval-title">
              <h2 id="approval-title" className="text-base font-medium">
                Aprobación
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  Tasa de hoy {rate.usdToBs} · Total <strong className="font-medium">{formatBs(String(bsPreview))}</strong>
                </p>
                {user.role === "SUPERADMIN" && <ExchangeRateDialog rate={rate.usdToBs} />}
              </div>
              <ApprovalPanel saleId={sale.id} saleCode={sale.saleCode} />
            </section>
          </>
        )}

        {sale.status === "EDICION_HABILITADA" && (
          <>
            <Separator />
            <section className="flex flex-col gap-3" aria-labelledby="edit-title">
              <h2 id="edit-title" className="text-base font-medium">
                Edición
              </h2>
              {pending ? (
                <>
                  <p>
                    Solicitud sin responder: <span className="text-muted-foreground">{pending.reason}</span>
                  </p>
                  {canApprove && <EditDecisionButtons requestId={pending.id} />}
                </>
              ) : (
                <p>La edición fue aprobada. Falta que la venta se corrija y se reenvíe.</p>
              )}
              {canSell && canResubmit(sale) && (
                <Button asChild className="self-start">
                  <Link href={`/dashboard/ventas/${sale.id}/editar`}>
                    <Pencil />
                    Editar y reenviar
                  </Link>
                </Button>
              )}
            </section>
          </>
        )}

        {isSeller && awaitingApproval && !pending && (
          <div>
            <EditRequestDialog saleId={sale.id} />
          </div>
        )}

        {(sale.editRequests.length > 0 || sale.returns.length > 0) && (
          <>
            <Separator />
            <section className="flex flex-col gap-2" aria-labelledby="history-title">
              <h2 id="history-title" className="text-base font-medium">
                Historial
              </h2>
              <ul className="flex flex-col gap-2">
                {sale.editRequests.map((request) => (
                  <li key={request.id}>
                    Edición {EDIT_LABELS[request.status].toLowerCase()} · {formatDate(request.createdAt)}
                    <span className="text-muted-foreground block">{request.reason}</span>
                  </li>
                ))}
                {sale.returns.map((entry) => (
                  <li key={entry.id}>
                    <Link href="/dashboard/devoluciones" className="underline underline-offset-4">
                      Devolución {entry.returnCode}
                    </Link>{" "}
                    · {formatDate(entry.createdAt)}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}
