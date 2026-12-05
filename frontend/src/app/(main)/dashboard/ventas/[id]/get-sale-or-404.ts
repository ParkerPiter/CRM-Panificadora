import { notFound } from "next/navigation";

import { ApiError } from "@/lib/api-error";
import { getSale } from "@/server/data/sales";

/** El backend impide a un Vendedor ver ventas ajenas (403): aquí se trata igual que "no existe". */
export async function getSaleOr404(id: string) {
  try {
    return await getSale(id);
  } catch (error) {
    if (error instanceof ApiError && [403, 404, 422].includes(error.status)) notFound();
    throw error;
  }
}
