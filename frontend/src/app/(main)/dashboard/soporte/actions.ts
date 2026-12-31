"use server";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { SUPPORT_KINDS, type SupportFormValues, supportSchema } from "@/lib/schemas/support";
import { sendTicket } from "@/server/data/support";
import { requireAccess } from "@/server/session";

export async function sendTicketAction(values: SupportFormValues): Promise<ActionResult> {
  await requireAccess("/dashboard/soporte");
  const parsed = supportSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    const { emailSent } = await sendTicket({ title: SUPPORT_KINDS[parsed.data.kind], message: parsed.data.message });
    return emailSent ? { ok: true } : { ok: true, warning: "Tu reporte quedó guardado, pero el correo no salió." };
  } catch (error) {
    return toActionError(error);
  }
}
