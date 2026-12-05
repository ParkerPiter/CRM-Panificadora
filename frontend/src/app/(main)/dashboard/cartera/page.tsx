import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listClients } from "@/server/data/clients";
import { listCreditLevels } from "@/server/data/credit-levels";
import { listUsers } from "@/server/data/users";
import { requireAccess } from "@/server/session";
import type { ApiClient, ApiSellerRef } from "@/types/api";

import { ClientDialog } from "./_components/client-dialog";
import { ClientsTable } from "./_components/clients-table";

export const metadata: Metadata = { title: "Cartera de clientes | Panificadora Santa Cruz" };

/**
 * Solo el Superadmin puede listar usuarios. Contabilidad toma los vendedores de la propia cartera,
 * así que no ve a quien todavía no tiene clientes.
 */
async function getSellers(isSuperadmin: boolean, clients: ApiClient[]): Promise<ApiSellerRef[]> {
  if (isSuperadmin) {
    const users = await listUsers({ role: "VENDEDOR" });
    return users.data.map(({ id, fullName, username }) => ({ id, fullName, username }));
  }
  return [...new Map(clients.map((client) => [client.seller.id, client.seller])).values()];
}

export default async function Page({ searchParams }: { searchParams: Promise<{ vendedor?: string }> }) {
  const { user } = await requireAccess("/dashboard/cartera");
  const isSeller = user.role === "VENDEDOR";

  // El backend impide que un vendedor consulte clientes ajenos.
  const [clients, creditLevels, { vendedor }] = await Promise.all([
    listClients(isSeller ? { sellerId: user.id } : {}),
    listCreditLevels(),
    searchParams,
  ]);
  const sellers = isSeller ? undefined : await getSellers(user.role === "SUPERADMIN", clients.data);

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
