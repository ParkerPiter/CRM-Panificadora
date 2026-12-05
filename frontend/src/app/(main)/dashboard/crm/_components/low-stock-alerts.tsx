import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import type { ApiDashboardSummary } from "@/types/api";

export function LowStockAlerts({ products }: { products: ApiDashboardSummary["lowStockAlerts"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Stock bajo</CardTitle>
        <CardDescription>Lo que hay que reponer, de menor a mayor.</CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/inventario">Inventario</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <Empty>
            <EmptyDescription>Todos los productos están sobre su mínimo.</EmptyDescription>
          </Empty>
        ) : (
          <ul className="flex max-h-64 flex-col gap-3 overflow-y-auto">
            {products.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-3">
                <p className="truncate font-medium text-sm">{product.name}</p>
                <span className="shrink-0 text-sm tabular-nums">
                  <span className="text-destructive">{product.currentStock}</span>
                  <span className="text-muted-foreground"> / mín. {product.minStockAlert}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
