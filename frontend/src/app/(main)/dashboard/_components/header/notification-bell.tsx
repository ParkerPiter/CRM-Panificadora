import { getUnreadSummary } from "@/server/data/notifications";

import { LiveNotificationBell } from "./live-notification-bell";

export async function NotificationBell() {
  // El contador es un adorno: si falla no debe tumbar la pantalla. Después se actualiza solo en el navegador.
  const summary = await getUnreadSummary().catch(() => ({ unread: 0, latest: [] }));

  return <LiveNotificationBell initial={summary} />;
}
