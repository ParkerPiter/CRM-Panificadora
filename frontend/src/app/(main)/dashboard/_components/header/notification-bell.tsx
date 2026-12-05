import Link from "next/link";

import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { countUnread } from "@/server/data/notifications";

export async function NotificationBell() {
  // El contador es un adorno: si falla no debe tumbar la pantalla.
  // Vive en el layout, así que se actualiza al recargar o tras una acción, no en cada navegación.
  const unread = await countUnread().catch(() => 0);

  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link
        href="/dashboard/notificaciones"
        aria-label={unread > 0 ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
      >
        <Bell />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="bg-destructive absolute top-0 right-0 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 text-white tabular-nums"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}
