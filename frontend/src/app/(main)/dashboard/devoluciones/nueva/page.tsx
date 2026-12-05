import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listClients } from "@/server/data/clients";
import { listEligibleSales } from "@/server/data/returns";
import { requireRole } from "@/server/session";

import { ReturnForm } from "../_components/return-form";

export const metadata: Metadata = { title: "Registrar devolución | Panificadora Santa Cruz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { user } = await requireRole("VENDEDOR", "SUPERADMIN");
  const [clients, { cliente }] = await Promise.all([
    listClients(user.role === "VENDEDOR" ? { sellerId: user.id } : {}),
    searchParams,
  ]);
  const clientId = clients.data.find((client) => client.id === cliente)?.id;
  const sales = clientId ? await listEligibleSales(clientId) : [];

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Registrar devolución</CardTitle>
        <CardDescription>Solo ventas entregadas dentro del plazo de devolución (5 días).</CardDescription>
      </CardHeader>
      <CardContent>
        <ReturnForm
          // Otro cliente es otro formulario.
          key={clientId ?? "none"}
          clients={clients.data.map(({ id, name }) => ({ id, name }))}
          clientId={clientId}
          sales={sales}
        />
      </CardContent>
    </Card>
  );
}
