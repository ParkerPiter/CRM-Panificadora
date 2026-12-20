import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasProof } from "@/lib/proof";
import { canResubmit } from "@/lib/sale-state";
import { getTodayRate } from "@/server/data/exchange-rate";
import { listProducts } from "@/server/data/products";
import { requireAccess } from "@/server/session";

import { SaleWizard } from "../../_components/sale-wizard";
import { getSaleOr404 } from "../get-sale-or-404";

export const metadata: Metadata = {
  title: "Editar venta | Panificadora Santa Cruz",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireAccess("/dashboard/ventas/nueva");
  const { id } = await params;
  const sale = await getSaleOr404(id);
  if (!canResubmit(sale)) redirect(`/dashboard/ventas/${sale.id}`);

  const [products, rate] = await Promise.all([listProducts(), getTodayRate()]);

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Editar {sale.saleCode}</CardTitle>
        <CardDescription>Al reenviarla vuelve a quedar por aprobar.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <SaleWizard
          clients={[sale.client]}
          products={products.data}
          rate={rate.usdToBs}
          isSeller={user.role === "VENDEDOR"}
          sale={{
            id: sale.id,
            clientId: sale.clientId,
            saleType: sale.saleType,
            quantities: Object.fromEntries(sale.items.map((item) => [item.productId, String(Number(item.quantity))])),
            hasProof: hasProof(sale.paymentProofUrl),
            proofUrl: sale.paymentProofUrl,
          }}
        />
      </CardContent>
    </Card>
  );
}
