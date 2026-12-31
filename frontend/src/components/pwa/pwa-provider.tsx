"use client";

import { SerwistProvider } from "@serwist/turbopack/react";

/**
 * Registra el service worker solo en producción (en desarrollo estorba al recargar).
 * `cacheOnNavigation` queda apagado: guardaría las páginas del panel, que llevan datos de sesión.
 * `reloadOnOnline` queda apagado para no recargar una pantalla con un formulario a medias.
 */
export function PwaProvider() {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={process.env.NODE_ENV !== "production"}
      cacheOnNavigation={false}
      reloadOnOnline={false}
    />
  );
}
