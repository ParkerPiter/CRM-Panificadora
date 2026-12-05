import type { Metadata } from "next";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listProducts } from "@/server/data/products";
import { requireAccess } from "@/server/session";

import { ProductDialog } from "./_components/product-dialog";
import { ProductsTable } from "./_components/products-table";

export const metadata: Metadata = { title: "Productos | Panificadora Santa Cruz" };

export default async function Page() {
  await requireAccess("/dashboard/productos");
  const products = await listProducts({ includeInactive: true });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Productos</CardTitle>
        <CardDescription>Catálogo con precios en USD, IVA y stock mínimo.</CardDescription>
        <CardAction>
          <ProductDialog existingSkus={products.data.map((product) => product.sku)} />
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <ProductsTable products={products.data} />
      </CardContent>
    </Card>
  );
}
