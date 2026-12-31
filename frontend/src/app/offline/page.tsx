import type { Metadata } from "next";

import { OfflineActions } from "./offline-actions";

export const dynamic = "force-static";
export const metadata: Metadata = { title: "Sin conexión | Panificadora Santa Cruz" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Sin conexión</h1>
      <p className="text-muted-foreground text-sm">
        No hay internet en este momento. Por seguridad la app no guarda tus ventas ni tus clientes sin conexión: vuelve
        a intentarlo cuando recuperes la señal.
      </p>
      <OfflineActions />
    </main>
  );
}
