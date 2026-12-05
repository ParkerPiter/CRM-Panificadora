"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, toActionError } from "@/lib/api-error";
import { createProductSchema, type ProductFormValues, updateProductSchema } from "@/lib/schemas/products";
import { createProduct, updateProduct } from "@/server/data/products";
import { requireAccess } from "@/server/session";

const INVALID: ActionResult = { ok: false, code: "validation_error", message: "Revisa los datos del formulario." };

export async function createProductAction(values: ProductFormValues): Promise<ActionResult> {
  await requireAccess("/dashboard/productos");
  const parsed = createProductSchema.safeParse(values);
  if (!parsed.success) return INVALID;

  try {
    await createProduct(parsed.data);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function updateProductAction(productId: string, values: ProductFormValues): Promise<ActionResult> {
  await requireAccess("/dashboard/productos");
  const parsed = updateProductSchema.safeParse(values);
  if (!parsed.success) return INVALID;

  try {
    await updateProduct(String(productId), parsed.data);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
