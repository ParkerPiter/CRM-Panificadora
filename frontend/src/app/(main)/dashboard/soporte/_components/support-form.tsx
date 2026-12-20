"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { SelectField } from "@/components/form/select-field";
import { showActionError } from "@/components/form/show-action-error";
import { TextareaField } from "@/components/form/textarea-field";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SUPPORT_KINDS, type SupportFormValues, supportSchema } from "@/lib/schemas/support";

import { sendTicketAction } from "../actions";

const KIND_OPTIONS = Object.entries(SUPPORT_KINDS).map(([value, label]) => ({ value, label }));

export function SupportForm({ creatorName }: { creatorName: string }) {
  const [isPending, startTransition] = React.useTransition();
  const creatorId = React.useId();
  const form = useForm<SupportFormValues>({
    resolver: zodResolver(supportSchema, undefined, { raw: true }),
    defaultValues: { kind: "", message: "" },
  });

  const onSubmit = (values: SupportFormValues) => {
    startTransition(async () => {
      const result = await sendTicketAction(values);
      if (!result.ok) return showActionError(result, form);
      if (result.warning) toast.warning(result.warning);
      else toast.success("Reporte enviado al desarrollador.");
      form.reset();
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <Field className="gap-1.5">
          <FieldLabel htmlFor={creatorId}>Creado por</FieldLabel>
          <Input id={creatorId} value={creatorName} readOnly />
        </Field>
        <SelectField control={form.control} name="kind" label="Asunto" placeholder="Elige un asunto" options={KIND_OPTIONS} />
        <TextareaField control={form.control} name="message" label="Mensaje" rows={6} />
      </FieldGroup>
      <Button type="submit" className="self-end" disabled={isPending}>
        {isPending ? "Enviando…" : "Enviar reporte"}
      </Button>
    </form>
  );
}
