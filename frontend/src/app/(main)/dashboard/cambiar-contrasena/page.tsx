import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAccess } from "@/server/session";

import { ChangePasswordForm } from "./_components/change-password-form";

export const metadata: Metadata = { title: "Cambiar contraseña | Panificadora Santa Cruz" };

export default async function Page() {
  await requireAccess("/dashboard/cambiar-contrasena");

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Cambiar contraseña</CardTitle>
        <CardDescription>
          Escribe tu contraseña actual para elegir una nueva. Se cerrarán tus sesiones en otros dispositivos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChangePasswordForm />
      </CardContent>
    </Card>
  );
}
