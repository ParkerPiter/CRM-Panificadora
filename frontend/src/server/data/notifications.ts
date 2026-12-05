import { api, seg } from "@/server/api-client";
import type { ApiNotification } from "@/types/api";

interface NotificationPage {
  data: ApiNotification[];
  meta: { total: number };
}

/** shortcut: solo las 100 más recientes; paginar si alguien necesita las anteriores. */
export function listNotifications(unreadOnly = false) {
  return api<NotificationPage>(`/api/notifications?per_page=100${unreadOnly ? "&unreadOnly=true" : ""}`);
}

export async function countUnread(): Promise<number> {
  return (await api<NotificationPage>("/api/notifications?per_page=1&unreadOnly=true")).meta.total;
}

export async function markNotificationRead(id: string): Promise<void> {
  await api(`/api/notifications/${seg(id)}/read`, { method: "PATCH" });
}
