import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAccess } from "@/server/session";

import { SupportForm } from "./_components/support-form";

export const metadata: Metadata = { title: "Soporte | Panificadora Santa Cruz" };

export default async function Page() {
  const { user } = await requireAccess("/dashboard/soporte");

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <CardTitle className="text-xl">Soporte técnico</CardTitle>
        <CardDescription>Tu reporte le llega al desarrollador. Tu rol y correo se adjuntan solos.</CardDescription>
      </CardHeader>
      <CardContent>
        <SupportForm creatorName={user.fullName} />
      </CardContent>
    </Card>
  );
}
