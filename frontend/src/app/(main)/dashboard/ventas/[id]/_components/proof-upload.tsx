"use client";

import * as React from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PROOF_ACCEPT, proofError } from "@/lib/proof";

import { uploadProofAction } from "../../actions";

export function ProofUpload({ saleId, replace }: { saleId: string; replace: boolean }) {
  const [error, setError] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const id = React.useId();

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("proof") as File;
    const problem = file.size ? proofError(file) : "Elige el archivo del comprobante.";
    if (problem) return setError(problem);

    startTransition(async () => {
      const result = await uploadProofAction(saleId, form);
      if (!result.ok) return setError(result.message);
      toast.success("Comprobante cargado.");
      formElement.reset();
    });
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-2">
      <Field className="gap-1.5" data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={id}>{replace ? "Reemplazar comprobante" : "Cargar comprobante de pago"}</FieldLabel>
        <Input
          id={id}
          name="proof"
          type="file"
          accept={PROOF_ACCEPT}
          className="h-auto py-2"
          aria-invalid={Boolean(error)}
          onChange={() => setError("")}
        />
        <FieldDescription>JPG, PNG o PDF de hasta 5 MB. Marca la venta como pagada.</FieldDescription>
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <Button type="submit" variant="outline" className="self-start" disabled={isPending}>
        {isPending ? "Subiendo…" : "Subir comprobante"}
      </Button>
    </form>
  );
}
