/** PDF de la nota. El backend exige el token, que el navegador no tiene: se entrega desde aquí. */
import { seg, apiFetch } from "@/server/api-client";
import { requireAccess } from "@/server/session";

import { fileResponse, notAvailable } from "../file-response";
import { getSaleOr404 } from "../get-sale-or-404";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAccess("/dashboard/ventas/[id]");
  const sale = await getSaleOr404((await params).id);
  if (!sale.invoice) return notAvailable();

  try {
    const response = await apiFetch(`/api/invoices/${seg(sale.invoice.id)}/pdf`);
    return fileResponse(response, `${sale.invoice.invoiceCode}.pdf`);
  } catch {
    return notAvailable();
  }
}
