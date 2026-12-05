"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatUsd } from "@/lib/format";
import { returnPayloadSchema } from "@/lib/schemas/returns";
import type { ApiEligibleSale } from "@/types/api";

import { createReturnAction } from "../actions";

interface ReturnFormProps {
  clients: { id: string; name: string }[];
  clientId?: string;
  sales: ApiEligibleSale[];
}

export function ReturnForm({ clients, clientId, sales }: ReturnFormProps) {
  const router = useRouter();
  const [saleId, setSaleId] = React.useState(sales.length === 1 ? sales[0].id : "");
  const [quantities, setQuantities] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState("");
  const [isLoading, startLoading] = React.useTransition();
  const [isPending, startTransition] = React.useTransition();

  const sale = sales.find((candidate) => candidate.id === saleId);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!sale || !clientId) return setError("Elige el cliente y la venta.");

    const items: { productId: string; quantity: number }[] = [];
    for (const item of sale.items) {
      const raw = quantities[item.productId]?.trim();
      if (!raw) continue;
      const quantity = Number(raw.replace(",", "."));
      if (!(quantity > 0)) return setError(`Revisa la cantidad de ${item.product.name}.`);
      if (quantity > item.returnableQuantity) {
        return setError(`De ${item.product.name} solo se pueden devolver ${item.returnableQuantity}.`);
      }
      items.push({ productId: item.productId, quantity });
    }

    const payload = {
      saleId: sale.id,
      clientId,
      reason: reason.trim() || undefined,
      notes: notes.trim() || undefined,
      items,
    };
    const parsed = returnPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return setError(items.length ? parsed.error.issues[0].message : "Indica qué cantidad se devuelve.");
    }

    startTransition(async () => {
      const result = await createReturnAction(parsed.data);
      if (!result.ok) return setError(result.message);
      toast.success("Devolución registrada.");
      router.push("/dashboard/devoluciones");
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field className="gap-1.5">
        <FieldLabel htmlFor="return-client">Cliente</FieldLabel>
        <Select
          value={clientId ?? ""}
          onValueChange={(value) =>
            startLoading(() => router.replace(`/dashboard/devoluciones/nueva?cliente=${value}`))
          }
        >
          <SelectTrigger id="return-client" className="w-full">
            <SelectValue placeholder="Elige un cliente" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      {isLoading && <p className="text-muted-foreground text-sm">Buscando ventas…</p>}

      {!isLoading && clientId && !sales.length && (
        <p role="status" className="rounded-lg border p-3 text-sm">
          La devolución no aplica: este cliente no tiene ventas entregadas dentro del plazo.
        </p>
      )}

      {sales.length > 0 && (
        <RadioGroup
          aria-label="Venta"
          value={saleId}
          onValueChange={(value) => {
            setSaleId(value);
            setQuantities({});
            setError("");
          }}
          className="gap-2"
        >
          {sales.map((candidate) => (
            <FieldLabel key={candidate.id} htmlFor={`sale-${candidate.id}`}>
              <Field orientation="horizontal">
                <RadioGroupItem id={`sale-${candidate.id}`} value={candidate.id} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-medium break-words">{candidate.saleCode}</span>
                  <span className="text-muted-foreground text-xs">
                    {formatDate(candidate.createdAt)} · {formatUsd(candidate.totalUsd)} ·{" "}
                    {candidate.remainingReturnWindowDays === 0
                      ? "último día"
                      : `quedan ${candidate.remainingReturnWindowDays} días`}
                  </span>
                </span>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      )}

      {sale && (
        <FieldGroup className="gap-4">
          {sale.items.map((item) => (
            <Field key={item.id} className="gap-1.5">
              <FieldLabel htmlFor={`qty-${item.productId}`}>{item.product.name}</FieldLabel>
              <Input
                id={`qty-${item.productId}`}
                inputMode="decimal"
                placeholder="0"
                disabled={item.returnableQuantity <= 0}
                value={quantities[item.productId] ?? ""}
                onChange={(event) => {
                  setError("");
                  setQuantities((current) => ({ ...current, [item.productId]: event.target.value }));
                }}
              />
              <FieldDescription>
                Máximo {item.returnableQuantity} de {Number(item.quantity)} vendidos.
              </FieldDescription>
            </Field>
          ))}
          <Field className="gap-1.5">
            <FieldLabel htmlFor="return-reason">Motivo (opcional)</FieldLabel>
            <Input
              id="return-reason"
              placeholder="Cambio por frescura"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <Field className="gap-1.5">
            <FieldLabel htmlFor="return-notes">Notas (opcional)</FieldLabel>
            <Textarea id="return-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </FieldGroup>
      )}

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      <div className="flex justify-between gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/dashboard/devoluciones")}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!sale || isPending}>
          {isPending ? "Registrando…" : "Registrar devolución"}
        </Button>
      </div>
    </form>
  );
}
