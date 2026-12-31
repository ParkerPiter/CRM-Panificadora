import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { formatUsd } from "@/lib/format";
import type { ApiDashboardSummary } from "@/types/api";

export function TopProducts({ products }: { products: ApiDashboardSummary["topRequestedProducts"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Más pedidos</CardTitle>
        <CardDescription>Acumulado histórico, no solo de hoy.</CardDescription>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <Empty>
            <EmptyDescription>Aparecerán cuando se registren ventas.</EmptyDescription>
          </Empty>
        ) : (
          <ol className="flex flex-col gap-3">
            {products.map((product) => (
              <li key={product.productId} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm">{product.name}</p>
                  <p className="text-muted-foreground text-xs">{formatUsd(String(product.totalUsd))}</p>
                </div>
                <span className="shrink-0 text-sm tabular-nums">{product.totalQuantity} und.</span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
