"use client";

import * as React from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InvoiceType } from "@/types/api";

import { approveSaleAction, rejectSaleAction } from "../../actions";

const INVOICE_LABELS: Record<InvoiceType, string> = {
  NOTA_COMUN: "Nota de despacho",
  NOTA_FISCAL: "Nota fiscal",
};

export function ApprovalPanel({ saleId, saleCode }: { saleId: string; saleCode: string }) {
  const [invoiceType, setInvoiceType] = React.useState<InvoiceType>("NOTA_COMUN");
  const id = React.useId();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>Facturar como</Label>
        <Select value={invoiceType} onValueChange={(value) => setInvoiceType(value as InvoiceType)}>
          <SelectTrigger id={id} className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {Object.entries(INVOICE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap gap-2">
        <ConfirmAction
          label="Aprobar venta"
          title={`¿Aprobar ${saleCode} con ${INVOICE_LABELS[invoiceType].toLowerCase()}?`}
          description="Se descuenta el inventario, se fija la tasa de hoy y se genera el PDF. No se puede deshacer."
          success="Venta aprobada."
          action={() => approveSaleAction(saleId, invoiceType)}
        />
        <ConfirmAction
          destructive
          label="Rechazar venta"
          title={`¿Rechazar ${saleCode}?`}
          description="La venta queda rechazada y no se puede recuperar."
          success="Venta rechazada."
          action={() => rejectSaleAction(saleId)}
        />
      </div>
    </div>
  );
}
