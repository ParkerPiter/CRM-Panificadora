"use client";

import * as React from "react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Bell } from "lucide-react";
import { toast } from "sonner";

import { NOTIFICATION_TYPE_META } from "@/components/notifications/notification-type";
import { armNotificationSound, playNotificationSound } from "@/components/pwa/notification-sound";
import { Button } from "@/components/ui/button";
import type { UnreadSummary } from "@/server/data/notifications";

// Sin websocket: se pregunta poco. El backend permite 200 peticiones por minuto a todo el frontend junto.
const POLL_MS = 30_000;
const MIN_GAP_MS = 15_000; // entre dos consultas, aunque la pestaña vuelva a verse muchas veces
const MAX_DELAY_MS = 5 * 60_000;
const NOTIFICATIONS_PATH = "/dashboard/notificaciones";

export function LiveNotificationBell({ initial }: { initial: UnreadSummary }) {
  const [unread, setUnread] = React.useState(initial.unread);
  const router = useRouter();
  const pathname = usePathname();
  // Las funciones de abajo viven en un efecto que corre una vez: leen lo último por referencia.
  const onNotificationsPage = React.useRef(false);
  onNotificationsPage.current = pathname.startsWith(NOTIFICATIONS_PATH);

  React.useEffect(() => {
    const known = new Set(initial.latest.map((notice) => notice.id));
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastCheck = 0;
    let failures = 0;
    let stopped = false;

    const schedule = () => {
      clearTimeout(timer);
      if (stopped) return;
      timer = setTimeout(check, Math.min(POLL_MS * 2 ** failures, MAX_DELAY_MS));
    };

    async function check() {
      // Con la pestaña oculta no se pregunta; al volver a verse, visibilitychange retoma.
      if (document.visibilityState !== "visible") return;
      lastCheck = Date.now();
      try {
        const response = await fetch(`${NOTIFICATIONS_PATH}/unread`, { cache: "no-store" });
        if (response.status === 401) {
          stopped = true; // sesión vencida: la próxima navegación pedirá entrar de nuevo
          return;
        }
        if (!response.ok) throw new Error(String(response.status));

        const summary = (await response.json()) as UnreadSummary;
        failures = 0;
        setUnread(summary.unread);

        const fresh = summary.latest.filter((notice) => !known.has(notice.id));
        for (const notice of summary.latest) known.add(notice.id);
        if (fresh.length > 0) {
          const [first] = fresh;
          toast(fresh.length === 1 ? first!.title : `${fresh.length} avisos nuevos`, {
            description: fresh.length === 1 ? NOTIFICATION_TYPE_META[first!.type]?.label : first!.title,
            action: { label: "Ver", onClick: () => router.push(NOTIFICATIONS_PATH) },
          });
          playNotificationSound();
          // Si ya está en la lista, se actualiza sola.
          if (onNotificationsPage.current) router.refresh();
        }
      } catch {
        failures += 1; // 429 y caídas: se espera cada vez más
      }
      schedule();
    }

    const onVisible = () => {
      if (document.visibilityState !== "visible" || stopped) return;
      if (Date.now() - lastCheck >= MIN_GAP_MS) void check();
      else schedule();
    };

    document.addEventListener("visibilitychange", onVisible);
    const disarmSound = armNotificationSound();
    schedule();
    return () => {
      disarmSound();
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [initial.latest, router]);

  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href={NOTIFICATIONS_PATH} aria-label={unread > 0 ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}>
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
