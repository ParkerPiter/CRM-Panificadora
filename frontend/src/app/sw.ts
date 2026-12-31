/// <reference lib="webworker" />
import { CacheFirst, NetworkOnly, type PrecacheEntry, Serwist, StaleWhileRevalidate } from "serwist";

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: (PrecacheEntry | string)[] | undefined };

/**
 * Service worker del CRM.
 *
 * Regla de seguridad: NO se guarda nada que lleve sesión. Las páginas de /dashboard, /auth,
 * las rutas de comprobante y factura y las Server Actions pasan siempre por la red.
 * Solo se guardan archivos estáticos públicos (`/_next/static`, iconos) y la pantalla /offline.
 */
const serwist = new Serwist({
  // Solo archivos estáticos públicos y /offline: nunca páginas del panel.
  precacheEntries: (self.__SW_MANIFEST ?? []).filter((entry) => {
    const url = typeof entry === "string" ? entry : entry.url;
    return url.startsWith("/_next/static/") || url === "/offline";
  }),
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      // Las páginas siempre van a la red (llevan sesión). Pasar por aquí permite mostrar /offline si no hay señal.
      matcher: ({ request }) => request.destination === "document",
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({ cacheName: "static-assets" }),
    },
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/pwa-icon/"),
      handler: new StaleWhileRevalidate({ cacheName: "pwa-icons" }),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();

interface PushData {
  title?: string;
  body?: string;
  type?: string;
  url?: string;
}

/** Aviso push: solo se muestra si ninguna ventana de la app está visible (ahí ya sale la campana). */
self.addEventListener("push", (event) => {
  let data: PushData = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { title: "Panificadora Santa Cruz", body: event.data?.text() };
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.some((client) => client.visibilityState === "visible")) {
        for (const client of windows) client.postMessage({ type: "push-received" });
        return;
      }
      await self.registration.showNotification(data.title || "Panificadora Santa Cruz", {
        body: data.body,
        icon: "/pwa-icon/192",
        badge: "/pwa-icon/192",
        // Una venta por aprobar siempre avisa (tag por venta); el resto se agrupa por tipo.
        tag: data.type === "SALE_PENDING" ? `${data.type}:${data.url}` : data.type,
        renotify: true,
        // El sonido lo pone el sistema del teléfono; aquí solo se pide vibración y que no se oculte sola.
        vibrate: [200, 100, 200],
        requireInteraction: data.type === "SALE_PENDING",
        data: { url: data.url || "/dashboard/notificaciones" },
      } as NotificationOptions);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw = (event.notification.data as { url?: string } | undefined)?.url ?? "/dashboard/notificaciones";
  // Solo rutas internas: nunca se abre una dirección que venga de fuera.
  const target = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard/notificaciones";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        if ("navigate" in existing) await existing.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
