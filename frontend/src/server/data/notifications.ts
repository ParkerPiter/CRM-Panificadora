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

export interface UnreadSummary {
  unread: number;
  /** Las más recientes sin leer, para avisar de las nuevas sin pedir la lista completa. */
  latest: Pick<ApiNotification, "id" | "type" | "title">[];
}

/** Una sola petición liviana: la usan la campana al cargar y su consulta periódica. */
export async function getUnreadSummary(): Promise<UnreadSummary> {
  const { data, meta } = await api<NotificationPage>("/api/notifications?per_page=3&unreadOnly=true");
  return { unread: meta.total, latest: data.map(({ id, type, title }) => ({ id, type, title })) };
}

export async function markNotificationRead(id: string): Promise<void> {
  await api(`/api/notifications/${seg(id)}/read`, { method: "PATCH" });
}
