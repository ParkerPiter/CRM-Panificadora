"use client";

import { Truck } from "lucide-react";

import { ConfirmAction } from "@/components/confirm-action";

import { confirmDeliveryAction } from "../../actions";

export function DeliveryButton({
  saleId,
  saleCode,
}: {
  saleId: string;
  saleCode: string;
}) {
  return (
    <ConfirmAction
      variant="outline"
      label="Confirmar entrega"
      title={`¿Confirmar la entrega de ${saleCode}?`}
      description="Indica que el pedido llegó al cliente. Desde hoy se cuentan los 5 días para pedir una devolución."
      success="Entrega confirmada."
      action={() => confirmDeliveryAction(saleId)}
    />
  );
}
