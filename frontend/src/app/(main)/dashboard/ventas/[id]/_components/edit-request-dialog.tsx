"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { showActionError } from "@/components/form/show-action-error";
import { TextareaField } from "@/components/form/textarea-field";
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
import { editRequestSchema } from "@/lib/schemas/sales";

import { requestEditAction } from "../../actions";

type ReasonValues = { reason: string };

export function EditRequestDialog({ saleId }: { saleId: string }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<ReasonValues>({ resolver: zodResolver(editRequestSchema), defaultValues: { reason: "" } });

  const onSubmit = (values: ReasonValues) => {
    startTransition(async () => {
      const result = await requestEditAction(saleId, values);
      if (!result.ok) return showActionError(result, form);
      toast.success("Solicitud de edición enviada.");
      setOpen(false);
      form.reset();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Solicitar edición</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Solicitar edición</DialogTitle>
          <DialogDescription>
            Contabilidad debe aprobarla antes de que puedas cambiar la venta. Mientras tanto no se puede facturar.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <TextareaField control={form.control} name="reason" label="Motivo" rows={4} />
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Enviando…" : "Enviar solicitud"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
