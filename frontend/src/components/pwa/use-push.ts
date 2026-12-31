"use client";

import { useCallback, useEffect, useState } from "react";

import { getPushKeyAction, subscribePushAction, unsubscribePushAction } from "@/server/push-actions";

import { isStandalone } from "./use-pwa-install";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on" | "loading";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Avisos push de este dispositivo. El permiso se pide solo cuando la persona toca el interruptor. */
export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [serverEnabled, setServerEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      let next: PushState;
      if (!supported) next = isIos && !isStandalone() ? "needs-install" : "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else next = (await currentSubscription()) ? "on" : "off";
      const config = supported ? await getPushKeyAction() : { enabled: false };
      if (cancelled) return;
      setServerEnabled(config.enabled);
      setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async (): Promise<string | null> => {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setState(permission === "denied" ? "denied" : "off");
      return "No se concedió el permiso de avisos.";
    }
    const { enabled, publicKey } = await getPushKeyAction();
    if (!enabled) return "Los avisos no están activados en el servidor.";
    const registration = await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));
    const json = subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const result = await subscribePushAction(json, navigator.userAgent);
    if (!result.ok) {
      await subscription.unsubscribe();
      return result.message;
    }
    setState("on");
    return null;
  }, []);

  const disable = useCallback(async (): Promise<void> => {
    const subscription = await currentSubscription();
    if (subscription) {
      await unsubscribePushAction(subscription.endpoint);
      await subscription.unsubscribe();
    }
    setState("off");
  }, []);

  return { state, serverEnabled, enable, disable };
}
