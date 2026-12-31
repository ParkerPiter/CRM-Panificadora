"use client";

/**
 * Tono corto para los avisos con la app abierta. Se genera con Web Audio (sin archivos de audio).
 * Los navegadores solo dejan sonar tras un toque del usuario, así que el primer toque lo "desbloquea".
 * La notificación del teléfono (app cerrada) usa el sonido del sistema: Web Push no admite tonos propios.
 */
const STORAGE_KEY = "crm.sound";

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  return context;
}

export function isSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Sin almacenamiento disponible: se queda con el valor por defecto.
  }
}

/** Registra el desbloqueo en el primer toque; devuelve la función para quitarlo. */
export function armNotificationSound(): () => void {
  const unlock = () => {
    const ctx = getContext();
    if (ctx && ctx.state === "suspended") void ctx.resume();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

/** Dos notas ascendentes (≈0,5 s). No falla si el navegador no deja sonar. */
export function playNotificationSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime;
    [
      { freq: 880, at: 0 },
      { freq: 1318.5, at: 0.18 },
    ].forEach(({ freq, at }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(0.25, start + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start + at);
      osc.stop(start + at + 0.32);
    });
  } catch {
    // El sonido es un extra: nunca debe romper la campana.
  }
}
