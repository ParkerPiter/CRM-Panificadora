"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Settings2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { type PaymentAlertFormValues, paymentAlertSchema } from "@/lib/schemas/payment-alerts";
import type { ApiPaymentAlertConfig } from "@/types/api";

import { saveAlertConfigAction } from "../actions";

const hourOptions = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => {
    const hour = from + index;
    return { value: String(hour), label: `${String(hour).padStart(2, "0")}:00` };
  });

const MORNING_OPTIONS = hourOptions(0, 11);
const EVENING_OPTIONS = hourOptions(12, 23);

function getDefaultValues(config: ApiPaymentAlertConfig): PaymentAlertFormValues {
  return {
    daysThreshold: String(config.daysThreshold),
    morningHour: String(config.morningHour),
    eveningHour: String(config.eveningHour),
    isActive: config.isActive,
  };
}

export function AlertConfigDialog({ config }: { config: ApiPaymentAlertConfig }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<PaymentAlertFormValues>({
    resolver: zodResolver(paymentAlertSchema, undefined, { raw: true }),
    defaultValues: getDefaultValues(config),
  });

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(getDefaultValues(config));
  };

  const onSubmit = (values: PaymentAlertFormValues) => {
    startTransition(async () => {
      const result = await saveAlertConfigAction(values);
      if (!result.ok) return showActionError(result, form);
      toast.success("Alerta actualizada.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Settings2 />
          Configurar alerta
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Alerta de pago pendiente</DialogTitle>
          <DialogDescription>
            Avisa a Contabilidad y Superadmin cuando un pedido lleva muchos días sin pagarse. Es una sola alerta para
            todos los pedidos.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <TextField
              control={form.control}
              name="daysThreshold"
              label="Días sin pagar para avisar"
              inputMode="numeric"
              description="Se cuentan desde que se creó la venta."
            />
            <SelectField control={form.control} name="morningHour" label="Revisión de la mañana" options={MORNING_OPTIONS} />
            <SelectField control={form.control} name="eveningHour" label="Revisión de la noche" options={EVENING_OPTIONS} />
            <p className="text-muted-foreground text-xs">
              Las horas son las del servidor, que puede usar otra zona horaria (en Docker suele ser UTC: las 07:00
              serían las 03:00 en Venezuela).
            </p>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <Switch id="alert-active" checked={field.value} onCheckedChange={field.onChange} />
                  <FieldLabel htmlFor="alert-active">Alerta activa</FieldLabel>
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
