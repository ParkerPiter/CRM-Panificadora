"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { type PaymentAlertFormValues, paymentAlertSchema } from "@/lib/schemas/payment-alerts";
import { runAlertCheck, updateAlertConfig } from "@/server/data/payment-alerts";
import { requireAccess } from "@/server/session";

export async function saveAlertConfigAction(values: PaymentAlertFormValues): Promise<ActionResult> {
  await requireAccess("/dashboard/alertas-pago");
  const parsed = paymentAlertSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    await updateAlertConfig(parsed.data);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function runCheckAction(): Promise<ActionResult> {
  await requireAccess("/dashboard/alertas-pago");
  try {
    const { alertedCount, checkedCount } = await runAlertCheck();
    revalidatePath("/dashboard", "layout");
    return {
      ok: true,
      message:
        alertedCount > 0
          ? `Se enviaron ${alertedCount} ${alertedCount === 1 ? "aviso" : "avisos"}.`
          : `No hubo avisos nuevos (${checkedCount} revisados). Cada pedido avisa una vez al día.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
