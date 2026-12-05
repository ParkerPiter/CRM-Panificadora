import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listUsers } from "@/server/data/users";
import { requireAccess } from "@/server/session";

import { CreateUserDialog } from "./_components/create-user-dialog";
import { UsersTable } from "./_components/users-table";

export const metadata: Metadata = { title: "Usuarios | Panificadora Santa Cruz" };

export default async function Page() {
  const { user } = await requireAccess("/dashboard/usuarios");
  const users = await listUsers({ includeInactive: true });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Usuarios</CardTitle>
        <CardDescription>Crea las cuentas del equipo y da de baja las que ya no se usan.</CardDescription>
        <CardAction>
          <CreateUserDialog />
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <UsersTable users={users.data} currentUserId={user.id} />
      </CardContent>
    </Card>
  );
}
