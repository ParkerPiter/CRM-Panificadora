import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listClients } from "@/server/data/clients";
import { listCreditLevels } from "@/server/data/credit-levels";
import { requireAccess } from "@/server/session";

import { CreditLevelDialog } from "./_components/credit-level-dialog";
import { CreditLevelsTable } from "./_components/credit-levels-table";

export const metadata: Metadata = { title: "Niveles de crédito | Panificadora Santa Cruz" };

export default async function Page() {
  await requireAccess("/dashboard/niveles-credito");
  const [levels, clients] = await Promise.all([listCreditLevels({ includeInactive: true }), listClients()]);
  const rows = levels.data.map((level) => ({
    ...level,
    clientCount: clients.data.filter((client) => client.creditLevelId === level.id).length,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Niveles de crédito</CardTitle>
        <CardDescription>Cuántos días tiene un cliente para pagar según su nivel.</CardDescription>
        <CardAction>
          <CreditLevelDialog />
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <CreditLevelsTable levels={rows} />
      </CardContent>
    </Card>
  );
}
