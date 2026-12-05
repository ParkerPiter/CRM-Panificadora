"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { type ClientFormValues, clientSchema } from "@/lib/schemas/clients";
import { createClient, updateClient } from "@/server/data/clients";
import { requireAccess } from "@/server/session";

/** Sin `clientId` registra un cliente; con `clientId` lo edita. */
export async function saveClientAction(values: ClientFormValues, clientId?: string): Promise<ActionResult> {
  const { user } = await requireAccess("/dashboard/cartera");
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  const input = parsed.data;
  if (user.role === "VENDEDOR") input.sellerId = undefined;
  else if (!clientId && !input.sellerId) {
    const message = "Elige el vendedor responsable.";
    return { ok: false, code: "validation_error", message, fieldErrors: { sellerId: message } };
  }

  try {
    if (clientId) await updateClient(String(clientId), input);
    else await createClient(input);
  } catch (error) {
    return toActionError(error, { invalid_credit_level: "creditLevelId", seller_not_found: "sellerId" });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
