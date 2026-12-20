import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAlertConfig, listPendingPayments } from "@/server/data/payment-alerts";
import { requireAccess } from "@/server/session";

import { AlertConfigDialog } from "./_components/alert-config-dialog";
import { CheckNowButton } from "./_components/check-now-button";
import { PendingFilters } from "./_components/pending-filters";
import { PendingPaymentCard } from "./_components/pending-payment-card";

export const metadata: Metadata = { title: "Alertas de pago | Panificadora Santa Cruz" };

interface SearchParams {
  vencidas?: string;
  orden?: string;
}

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAccess("/dashboard/alertas-pago");
  const { vencidas, orden } = await searchParams;
  const onlyExceeded = vencidas === "1";
  const sort = orden === "asc" ? "asc" : "desc";

  const [config, pending] = await Promise.all([getAlertConfig(), listPendingPayments({ onlyExceeded, sort })]);

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-xl">Alertas de pago</CardTitle>
        <CardDescription>
          {config.isActive
            ? `Se avisa cuando un pedido lleva ${config.daysThreshold} ${config.daysThreshold === 1 ? "día" : "días"} sin pagarse.`
            : "La alerta está desactivada: no se envían avisos."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <AlertConfigDialog config={config} />
          <CheckNowButton />
        </div>
        <PendingFilters onlyExceeded={onlyExceeded} sort={sort} />
        {pending.data.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {onlyExceeded ? "Ningún pedido pasó el plazo." : "No hay pedidos pendientes de pago."}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pending.data.map((payment) => (
              <PendingPaymentCard key={payment.id} payment={payment} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
