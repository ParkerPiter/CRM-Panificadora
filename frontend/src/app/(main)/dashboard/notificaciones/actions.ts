"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, toActionError } from "@/lib/api-error";
import { markNotificationRead } from "@/server/data/notifications";
import { requireAccess } from "@/server/session";

export async function markReadAction(notificationId: string): Promise<ActionResult> {
  await requireAccess("/dashboard/notificaciones");

  try {
    await markNotificationRead(String(notificationId));
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
