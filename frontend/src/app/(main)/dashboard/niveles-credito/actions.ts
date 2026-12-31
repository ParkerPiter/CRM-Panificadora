"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, toActionError } from "@/lib/api-error";
import { type CreditLevelFormValues, creditLevelSchema } from "@/lib/schemas/credit-levels";
import { createCreditLevel, updateCreditLevel } from "@/server/data/credit-levels";
import { requireAccess } from "@/server/session";

/** Sin `levelId` crea un nivel; con `levelId` lo edita. */
export async function saveCreditLevelAction(
  values: CreditLevelFormValues,
  levelId?: string,
): Promise<ActionResult> {
  await requireAccess("/dashboard/niveles-credito");
  const parsed = creditLevelSchema.safeParse(values);
  if (!parsed.success) return { ok: false, code: "validation_error", message: "Revisa los datos del formulario." };

  try {
    if (levelId) await updateCreditLevel(String(levelId), parsed.data);
    else await createCreditLevel(parsed.data);
  } catch (error) {
    return toActionError(error, { credit_level_code_taken: "code" });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
