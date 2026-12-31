import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "cn";
import type { ApiClientsSummary } from "@/types/api";

export function ClientsSummary({ summary }: { summary: ApiClientsSummary }) {
  const { kpis, crossTab, paymentConditions, bySeller } = summary;
  const cards = [
    { label: "Clientes activos", value: kpis.totalActiveClients },
    { label: "Solo factura fiscal", value: kpis.soloFacturaFiscal },
    { label: "Solo nota de despacho", value: kpis.soloNotaDespacho },
    { label: "Ambos documentos", value: kpis.ambosDocumentos },
    { label: "Sin definir", value: kpis.sinDefinir },
  ];

  return (
    <section className="space-y-4" aria-labelledby="clients-summary-title">
      <div className="space-y-1">
        <h2 id="clients-summary-title" className="text-2xl tracking-tight">
          Clientes
        </h2>
        <p className="text-muted-foreground text-sm">
          Qué documento recibe cada cliente según sus ventas aprobadas y cuánto tiempo tiene para pagar.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl leading-none tracking-tight tabular-nums">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {crossTab.rows.map((row) => (
          <Card key={row.modalidad}>
            <CardHeader>
              <CardTitle className="text-base">{row.modalidad}</CardTitle>
              <CardDescription className="tabular-nums">
                {row.totalClients} {row.totalClients === 1 ? "cliente" : "clientes"} · {row.participationPct}%
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-2 text-sm">
                {paymentConditions.map((condition) => {
                  const count = row.byPaymentCondition[condition] ?? 0;
                  return (
                    <div key={condition} className="flex items-center justify-between gap-3">
                      <dt className={cn(count === 0 && "text-muted-foreground")}>{condition}</dt>
                      <dd className={cn("font-medium tabular-nums", count === 0 && "text-muted-foreground font-normal")}>
                        {count}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>

      {bySeller.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Por vendedor</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {bySeller.map((seller) => (
                <li key={seller.sellerId} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium break-words">{seller.sellerName}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {seller.totalClients} clientes · Fiscal {seller.facturaFiscal} · Despacho {seller.notaDespacho} · Ambos{" "}
                    {seller.ambos} · Sin definir {seller.pendiente}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
