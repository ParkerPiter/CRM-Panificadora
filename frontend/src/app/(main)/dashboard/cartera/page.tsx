import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listClients } from "@/server/data/clients";
import { listCreditLevels } from "@/server/data/credit-levels";
import { listSellers } from "@/server/data/sellers";
import { requireAccess } from "@/server/session";

import { ClientDialog } from "./_components/client-dialog";
import { ClientsTable } from "./_components/clients-table";

export const metadata: Metadata = { title: "Cartera de clientes | Panificadora Santa Cruz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ vendedor?: string }> }) {
  const { user } = await requireAccess("/dashboard/cartera");
  const isSeller = user.role === "VENDEDOR";

  // El backend impide que un vendedor consulte clientes ajenos.
  const [clients, creditLevels, sellers, { vendedor }] = await Promise.all([
    listClients(isSeller ? { sellerId: user.id } : {}),
    listCreditLevels(),
    isSeller ? undefined : listSellers(),
    searchParams,
  ]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Cartera de clientes</CardTitle>
        <CardDescription>
          {isSeller ? "Clientes asignados a ti." : "Todos los clientes. Puedes filtrarlos por vendedor."}
        </CardDescription>
        <CardAction>
          <ClientDialog creditLevels={creditLevels.data} sellers={sellers} />
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <ClientsTable
          clients={clients.data}
          creditLevels={creditLevels.data}
          canSell={user.role !== "CONTABILIDAD"}
          sellers={sellers}
          initialSellerId={sellers?.find((seller) => seller.id === vendedor)?.id}
        />
      </CardContent>
    </Card>
  );
}
