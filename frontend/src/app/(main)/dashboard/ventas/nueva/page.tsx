import type { Metadata } from "next";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listClients } from "@/server/data/clients";
import { getTodayRate } from "@/server/data/exchange-rate";
import { listProducts } from "@/server/data/products";
import { requireAccess } from "@/server/session";

import { SaleWizard } from "../_components/sale-wizard";

export const metadata: Metadata = { title: "Nueva venta | Panificadora Santa Cruz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { user } = await requireAccess("/dashboard/ventas/nueva");
  const isSeller = user.role === "VENDEDOR";
  const [clients, products, rate, { cliente }] = await Promise.all([
    listClients(isSeller ? { sellerId: user.id } : {}),
    listProducts(),
    getTodayRate(),
    searchParams,
  ]);
  const activeClients = clients.data.filter((client) => client.isActive);

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Nueva venta</CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <SaleWizard
          clients={activeClients}
          products={products.data}
          rate={rate.usdToBs}
          isSeller={isSeller}
          initialClientId={activeClients.find((client) => client.id === cliente)?.id}
        />
      </CardContent>
    </Card>
  );
}
