"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { SelectField } from "@/components/form/select-field";
import { showActionError } from "@/components/form/show-action-error";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { type ClientFormValues, clientSchema, NO_LEVEL } from "@/lib/schemas/clients";
import type { ApiClient, ApiCreditLevel, ApiSellerRef } from "@/types/api";

import { saveClientAction } from "../actions";

function getDefaultValues(client?: ApiClient): ClientFormValues {
  return {
    name: client?.name ?? "",
    taxId: client?.taxId ?? "",
    phone: client?.phone ?? "",
    address: client?.address ?? "",
    creditLevelId: client?.creditLevelId ?? NO_LEVEL,
    sellerId: client?.sellerId ?? "",
  };
}

const levelLabel = (level: ApiCreditLevel) =>
  `${level.name}${level.creditDays === null ? "" : ` · ${level.creditDays} días`}${level.isActive ? "" : " (inactivo)"}`;

interface ClientDialogProps {
  client?: ApiClient;
  creditLevels: ApiCreditLevel[];
  /** Solo para quien registra clientes a nombre de un vendedor. */
  sellers?: ApiSellerRef[];
}

export function ClientDialog({ client, creditLevels, sellers }: ClientDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema, undefined, { raw: true }),
    defaultValues: getDefaultValues(client),
  });

  // Un nivel que se desactivó sigue visible en el cliente que ya lo tiene.
  const current = client?.creditLevel;
  const levels = current && !creditLevels.some((level) => level.id === current.id) ? [...creditLevels, current] : creditLevels;

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(getDefaultValues(client));
  };

  const onSubmit = (values: ClientFormValues) => {
    // Un nivel sin cambios no se reenvía como cambio: el backend rechaza reasignar uno inactivo.
    startTransition(async () => {
      const result = await saveClientAction(values, client?.id);
      if (!result.ok) return showActionError(result, form);
      toast.success(client ? "Cliente actualizado." : "Cliente registrado.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {client ? (
          <Button variant="outline" size="sm" aria-label={`Editar ${client.name}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <UserPlus />
            Nuevo cliente
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{client ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
          <DialogDescription>
            {client
              ? `Vendedor: ${client.seller.fullName}.`
              : "Sin nivel de crédito el cliente compra de contado y se avisa a Contabilidad."}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <TextField control={form.control} name="name" label="Nombre o empresa" />
            <TextField control={form.control} name="taxId" label="RIF o cédula" autoCapitalize="characters" />
            <TextField control={form.control} name="phone" label="Teléfono" type="tel" inputMode="tel" />
            <TextField control={form.control} name="address" label="Dirección" />
            <SelectField
              control={form.control}
              name="creditLevelId"
              label="Nivel de crédito"
              options={[
                { value: NO_LEVEL, label: "Sin nivel" },
                ...levels.map((level) => ({ value: level.id, label: levelLabel(level) })),
              ]}
            />
            {!client && sellers && (
              <SelectField
                control={form.control}
                name="sellerId"
                label="Vendedor responsable"
                placeholder="Elige un vendedor"
                options={sellers.map((seller) => ({ value: seller.id, label: seller.fullName }))}
              />
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : client ? "Guardar cambios" : "Registrar cliente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
