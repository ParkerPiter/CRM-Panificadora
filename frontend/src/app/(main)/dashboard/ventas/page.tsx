import type { Metadata } from "next";
import Link from "next/link";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listProducts } from "@/server/data/products";
import { listSales } from "@/server/data/sales";
import { requireAccess } from "@/server/session";

import { SalesHistory } from "./_components/sales-history";

export const metadata: Metadata = { title: "Ventas | Panificadora Santa Cruz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ producto?: string }> }) {
  const { user } = await requireAccess("/dashboard/ventas");
  const isSeller = user.role === "VENDEDOR";
  const [products, { producto }] = await Promise.all([listProducts(), searchParams]);
  // El listado no trae las líneas de cada venta: el filtro por producto lo aplica el backend.
  const productId = products.data.find((product) => product.id === producto)?.id;
  const sales = await listSales({ productId });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{isSeller ? "Mis ventas" : "Ventas"}</CardTitle>
        <CardDescription>Historial de ventas y adicionales.</CardDescription>
        <CardAction>
          <Button asChild>
            <Link href="/dashboard/ventas/nueva">
              <Plus />
              Nueva venta
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <SalesHistory
          sales={sales.data}
          showSeller={!isSeller}
          productId={productId}
          products={products.data.map(({ id, name }) => ({ id, name }))}
        />
      </CardContent>
    </Card>
  );
}
