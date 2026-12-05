import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAccess } from "@/server/session";

import { SupportForm } from "./_components/support-form";

export const metadata: Metadata = { title: "Soporte | Panificadora Santa Cruz" };

export default async function Page() {
  await requireAccess("/dashboard/soporte");

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <CardTitle className="text-xl">Soporte técnico</CardTitle>
        <CardDescription>Cuenta el problema. Tu nombre, rol y correo se adjuntan solos.</CardDescription>
      </CardHeader>
      <CardContent>
        <SupportForm />
      </CardContent>
    </Card>
  );
}
