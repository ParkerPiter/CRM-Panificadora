"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { type CreditLevelFormValues, creditLevelSchema } from "@/lib/schemas/credit-levels";
import type { ApiCreditLevel } from "@/types/api";

import { saveCreditLevelAction } from "../actions";

function getDefaultValues(level?: ApiCreditLevel): CreditLevelFormValues {
  return {
    code: level?.code ?? "",
    name: level?.name ?? "",
    creditDays: level?.creditDays?.toString() ?? "",
    description: level?.description ?? "",
    isActive: level?.isActive ?? true,
  };
}

export function CreditLevelDialog({ level }: { level?: ApiCreditLevel }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<CreditLevelFormValues>({
    resolver: zodResolver(creditLevelSchema, undefined, { raw: true }),
    defaultValues: getDefaultValues(level),
  });

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(getDefaultValues(level));
  };

  const onSubmit = (values: CreditLevelFormValues) => {
    startTransition(async () => {
      const result = await saveCreditLevelAction(values, level?.id);
      if (!result.ok) return showActionError(result, form);
      toast.success(level ? "Nivel actualizado." : "Nivel creado.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {level ? (
          <Button variant="outline" size="sm" aria-label={`Editar ${level.name}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <Plus />
            Nuevo nivel
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{level ? `Editar ${level.name}` : "Nuevo nivel de crédito"}</DialogTitle>
          <DialogDescription>
            {level ? `Código ${level.code}. El código no se puede cambiar.` : "El código no se puede cambiar después."}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            {!level && <TextField control={form.control} name="code" label="Código" autoCapitalize="characters" />}
            <TextField control={form.control} name="name" label="Nombre visible" />
            <TextField
              control={form.control}
              name="creditDays"
              label="Días para pagar"
              inputMode="numeric"
              description="Déjalo vacío si el plazo aún no está definido."
            />
            <TextField control={form.control} name="description" label="Descripción (opcional)" />
            {level && (
              <Controller
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <Switch id={`active-${level.id}`} checked={field.value} onCheckedChange={field.onChange} />
                    <FieldLabel htmlFor={`active-${level.id}`}>Disponible para asignar</FieldLabel>
                  </Field>
                )}
              />
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : level ? "Guardar cambios" : "Crear nivel"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
