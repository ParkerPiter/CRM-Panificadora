import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { formatBs, formatUsd } from "@/lib/format";
import type { ApiDashboardSummary } from "@/types/api";

export function KpiCards({ summary }: { summary: ApiDashboardSummary }) {
  const { todaySales, exchangeRateBs, lowStockAlerts } = summary;
  const cards = [
    {
      label: "Vendido hoy",
      value: formatUsd(String(todaySales.totalUsd)),
      detail: formatBs(String(todaySales.totalBs)),
    },
    { label: "Ventas de hoy", value: String(todaySales.count), detail: "Sin contar las rechazadas" },
    { label: "Tasa del día", value: formatBs(String(exchangeRateBs)), detail: "Por cada dólar" },
    { label: "Productos con stock bajo", value: String(lowStockAlerts.length), detail: "En su mínimo o por debajo" },
  ];

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-3xl tracking-tight">Resumen del día</h1>
        <p className="text-muted-foreground text-sm">Ventas, inventario y pendientes de la panificadora.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-3xl leading-none tracking-tight tabular-nums">{card.value}</p>
              <p className="text-muted-foreground text-sm">{card.detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
