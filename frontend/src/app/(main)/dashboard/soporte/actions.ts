"use server";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { type SupportInput, supportSchema } from "@/lib/schemas/support";
import { sendTicket } from "@/server/data/support";
import { requireAccess } from "@/server/session";

export async function sendTicketAction(values: SupportInput): Promise<ActionResult> {
  await requireAccess("/dashboard/soporte");
  const parsed = supportSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    const { emailSent } = await sendTicket(parsed.data);
    return emailSent ? { ok: true } : { ok: true, warning: "Tu reporte quedó guardado, pero el correo no salió." };
  } catch (error) {
    return toActionError(error);
  }
}
