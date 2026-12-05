"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { type ReturnPayload, returnPayloadSchema } from "@/lib/schemas/returns";
import { createReturn, reviewReturn } from "@/server/data/returns";
import { requireRole } from "@/server/session";

export async function createReturnAction(values: ReturnPayload): Promise<ActionResult> {
  await requireRole("VENDEDOR", "SUPERADMIN");
  const parsed = returnPayloadSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    await createReturn(parsed.data);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function reviewReturnAction(returnId: string): Promise<ActionResult> {
  await requireRole("CONTABILIDAD", "SUPERADMIN");

  try {
    await reviewReturn(String(returnId));
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
