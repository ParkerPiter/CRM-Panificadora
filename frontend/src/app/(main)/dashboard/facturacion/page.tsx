import type { Metadata } from "next";

import { SalesTable } from "@/components/sales/sales-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTodayRate } from "@/server/data/exchange-rate";
import { listSales } from "@/server/data/sales";
import { requireAccess } from "@/server/session";

import { ExchangeRateDialog } from "../ventas/_components/exchange-rate-dialog";

export const metadata: Metadata = { title: "Facturación | Panificadora Santa Cruz" };

export default async function Page() {
  const { user } = await requireAccess("/dashboard/facturacion");
  const [sales, rate] = await Promise.all([listSales(), getTodayRate()]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Facturación</CardTitle>
        <CardDescription>Ventas, su estado de aprobación, factura emitida y estado de pago.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <SalesTable
          sales={sales.data}
          showSeller
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
              <p>
                Tasa de hoy: <span className="font-medium tabular-nums">{rate.usdToBs}</span> Bs. por dólar
              </p>
              {user.role === "SUPERADMIN" && <ExchangeRateDialog rate={rate.usdToBs} />}
            </div>
          }
        />
      </CardContent>
    </Card>
  );
}
