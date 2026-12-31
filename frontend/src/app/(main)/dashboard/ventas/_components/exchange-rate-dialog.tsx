"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { exchangeRateSchema } from "@/lib/schemas/sales";

import { overrideRateAction } from "../actions";

type RateValues = { usdToBs: string };

/** Contingencia del Superadmin cuando la fuente de la tasa falla. */
export function ExchangeRateDialog({ rate }: { rate: number }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<RateValues>({
    resolver: zodResolver(exchangeRateSchema, undefined, { raw: true }),
    defaultValues: { usdToBs: String(rate) },
  });

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset({ usdToBs: String(rate) });
  };

  const onSubmit = (values: RateValues) => {
    startTransition(async () => {
      const result = await overrideRateAction(values);
      if (!result.ok) return showActionError(result, form);
      toast.success("Tasa de hoy actualizada.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Cambiar tasa
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Tasa manual de hoy</DialogTitle>
          <DialogDescription>
            Reemplaza la tasa del día. Las ventas ya aprobadas conservan la que se les aplicó.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <TextField control={form.control} name="usdToBs" label="Bolívares por dólar" inputMode="decimal" />
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : "Guardar tasa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
