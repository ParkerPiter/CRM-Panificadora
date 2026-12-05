import type { Metadata } from "next";
import Link from "next/link";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listReturns } from "@/server/data/returns";
import { requireAccess } from "@/server/session";

import { ReturnsTable } from "./_components/returns-table";

export const metadata: Metadata = { title: "Devoluciones | Panificadora Santa Cruz" };

export default async function Page() {
  const { user } = await requireAccess("/dashboard/devoluciones");
  const returns = await listReturns();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Devoluciones</CardTitle>
        <CardDescription>
          Cambios por producto más fresco. Cada una descuenta inventario al registrarse.
          {user.role !== "VENDEDOR" && (
            <>
              {" "}
              <Link href="/dashboard/inventario" className="underline underline-offset-4">
                Ver movimientos
              </Link>
            </>
          )}
        </CardDescription>
        {user.role !== "CONTABILIDAD" && (
          <CardAction>
            <Button asChild>
              <Link href="/dashboard/devoluciones/nueva">
                <Plus />
                Registrar
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-0">
        <ReturnsTable returns={returns.data} canReview={user.role !== "VENDEDOR"} showSeller={user.role !== "VENDEDOR"} />
      </CardContent>
    </Card>
  );
}
