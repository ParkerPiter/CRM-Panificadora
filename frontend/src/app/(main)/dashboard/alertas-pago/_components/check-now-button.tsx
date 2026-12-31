"use client";

import { ConfirmAction } from "@/components/confirm-action";

import { runCheckAction } from "../actions";

export function CheckNowButton() {
  return (
    <ConfirmAction
      variant="outline"
      label="Revisar ahora"
      title="¿Revisar los pagos pendientes ahora?"
      description="Se avisa a Contabilidad y Superadmin de los pedidos que pasaron el plazo. Cada pedido avisa una sola vez al día."
      success="Revisión terminada."
      action={runCheckAction}
    />
  );
}
