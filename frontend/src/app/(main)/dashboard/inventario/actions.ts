"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, toActionError } from "@/lib/api-error";
import { type StockLoadValues, stockLoadSchema } from "@/lib/schemas/inventory";
import { loadStock } from "@/server/data/inventory";
import { requireRole } from "@/server/session";

export async function loadStockAction(values: StockLoadValues): Promise<ActionResult> {
  await requireRole("SUPERADMIN");
  const parsed = stockLoadSchema.safeParse(values);
  if (!parsed.success) return { ok: false, code: "validation_error", message: "Revisa los datos del formulario." };

  try {
    await loadStock(parsed.data);
  } catch (error) {
    return toActionError(error, { insufficient_stock: "quantity", product_not_found: "productId" });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
