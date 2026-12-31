import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRealtimeStock, listMovements } from "@/server/data/inventory";
import { requireAccess } from "@/server/session";

import { InventoryTabs } from "./_components/inventory-tabs";
import { StockLoadDialog } from "./_components/stock-load-dialog";

export const metadata: Metadata = { title: "Inventario | Panificadora Santa Cruz" };

export default async function Page() {
  const { user } = await requireAccess("/dashboard/inventario");
  // Contabilidad consulta el inventario sin modificarlo.
  const canLoad = user.role === "SUPERADMIN";
  const [stock, movements] = await Promise.all([getRealtimeStock(), listMovements()]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Inventario</CardTitle>
        <CardDescription>Existencias de los productos activos y todo lo que las ha cambiado.</CardDescription>
        {canLoad && (
          <CardAction>
            <StockLoadDialog products={stock.data} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-0">
        <InventoryTabs stock={stock.data} movements={movements.data} canLoad={canLoad} />
      </CardContent>
    </Card>
  );
}
