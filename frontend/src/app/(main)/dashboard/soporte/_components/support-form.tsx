"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { showActionError } from "@/components/form/show-action-error";
import { TextareaField } from "@/components/form/textarea-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { type SupportInput, supportSchema } from "@/lib/schemas/support";

import { sendTicketAction } from "../actions";

export function SupportForm() {
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<SupportInput>({
    resolver: zodResolver(supportSchema),
    defaultValues: { title: "", message: "" },
  });

  const onSubmit = (values: SupportInput) => {
    startTransition(async () => {
      const result = await sendTicketAction(values);
      if (!result.ok) return showActionError(result, form);
      if (result.warning) toast.warning(result.warning);
      else toast.success("Reporte enviado a soporte.");
      form.reset();
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <TextField control={form.control} name="title" label="Título" />
        <TextareaField control={form.control} name="message" label="¿Qué pasó?" rows={6} />
      </FieldGroup>
      <Button type="submit" className="self-end" disabled={isPending}>
        {isPending ? "Enviando…" : "Enviar reporte"}
      </Button>
    </form>
  );
}
