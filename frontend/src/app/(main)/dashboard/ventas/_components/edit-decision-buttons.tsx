"use client";

import { ConfirmAction } from "@/components/confirm-action";

import { decideEditAction } from "../actions";

export function EditDecisionButtons({ requestId }: { requestId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        size="sm"
        label="Aprobar edición"
        title="¿Permitir que se edite la venta?"
        description="El vendedor podrá cambiarla y volver a enviarla para aprobación."
        success="Edición aprobada."
        action={() => decideEditAction(requestId, "APROBADA")}
      />
      <ConfirmAction
        size="sm"
        destructive
        label="Denegar edición"
        title="¿Denegar la edición?"
        description="La venta vuelve a quedar por aprobar, sin cambios."
        success="Edición denegada."
        action={() => decideEditAction(requestId, "DENEGADA")}
      />
    </div>
  );
}
