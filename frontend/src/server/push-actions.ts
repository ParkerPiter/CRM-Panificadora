"use server";

import { type ActionResult, toActionError } from "@/lib/api-error";

import { api } from "./api-client";
import { requireAccess } from "./session";

export interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** La clave pública se pide al backend en cada uso: no se compila dentro de la app. */
export async function getPushKeyAction(): Promise<{ enabled: boolean; publicKey: string }> {
  await requireAccess("/dashboard/notificaciones");
  try {
    const { data } = await api<{ data: { enabled: boolean; publicKey: string } }>("/api/push/public-key");
    return data;
  } catch {
    return { enabled: false, publicKey: "" };
  }
}

export async function subscribePushAction(subscription: PushSubscriptionJSON, userAgent: string): Promise<ActionResult> {
  await requireAccess("/dashboard/notificaciones");
  try {
    await api("/api/push/subscribe", {
      method: "POST",
      body: {
        endpoint: String(subscription.endpoint),
        keys: { p256dh: String(subscription.keys?.p256dh), auth: String(subscription.keys?.auth) },
        userAgent: String(userAgent).slice(0, 255),
      },
    });
  } catch (error) {
    return toActionError(error);
  }
  return { ok: true };
}

export async function unsubscribePushAction(endpoint: string): Promise<ActionResult> {
  await requireAccess("/dashboard/notificaciones");
  try {
    await api("/api/push/subscribe", { method: "DELETE", body: { endpoint: String(endpoint) } });
  } catch (error) {
    return toActionError(error);
  }
  return { ok: true };
}
