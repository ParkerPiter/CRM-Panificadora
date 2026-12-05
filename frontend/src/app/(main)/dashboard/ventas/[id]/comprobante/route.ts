/**
 * Comprobante de pago. Se llega por la venta (el backend comprueba que se pueda ver), nunca por nombre de
 * archivo. `paymentProofUrl` es texto libre en el backend, así que solo se aceptan destinos conocidos.
 */
import { apiFetch } from "@/server/api-client";
import { requireAccess } from "@/server/session";

import { fileResponse, notAvailable } from "../file-response";
import { getSaleOr404 } from "../get-sale-or-404";

const LOCAL_FILE = /^\/api\/storage\/proofs\/[a-zA-Z0-9._-]+$/;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAccess("/dashboard/ventas/[id]");
  const sale = await getSaleOr404((await params).id);
  const url = URL.parse(sale.paymentProofUrl ?? "");
  if (!url) return notAvailable();

  if (LOCAL_FILE.test(url.pathname)) {
    try {
      return fileResponse(await apiFetch(url.pathname), url.pathname.split("/").pop() ?? "comprobante");
    } catch {
      return notAvailable();
    }
  }
  // Con almacenamiento S3 la URL ya viene firmada (caduca en 1 h).
  if (process.env.S3_PUBLIC_ORIGIN && url.origin === process.env.S3_PUBLIC_ORIGIN) return Response.redirect(url);
  return notAvailable();
}
