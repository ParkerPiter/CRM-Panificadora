import { unsubscribePushAction } from "@/server/push-actions";

/**
 * Borra lo que la app guardó en este dispositivo y deja de recibir avisos de esta cuenta.
 * Se llama al cerrar sesión, antes de que se borren las cookies (equipos compartidos).
 */
export async function clearDeviceData(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await unsubscribePushAction(subscription.endpoint).catch(() => undefined);
        await subscription.unsubscribe();
      }
    }
  } catch {
    // Si falla la baja de avisos, el cierre de sesión continúa igual.
  }
  try {
    if ("caches" in window) {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } catch {
    // Si el navegador no deja borrar, el cierre de sesión continúa igual.
  }
}
