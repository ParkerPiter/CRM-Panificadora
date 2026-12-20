"use client";

import * as React from "react";

import { toast } from "sonner";

import { ProofPicker } from "@/components/sales/proof-picker";
import { Button } from "@/components/ui/button";

import { uploadProofAction } from "../../actions";

/** Carga o cambia la captura de pago desde el detalle. `url` es el comprobante actual, si lo hay. */
export function ProofUpload({ saleId, url }: { saleId: string; url: string | null }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState("");
  const [resetKey, setResetKey] = React.useState(0);
  const [isPending, startTransition] = React.useTransition();

  const save = () => {
    if (!file) return setError("Elige la captura de pago.");
    const form = new FormData();
    form.set("proof", file);
    startTransition(async () => {
      const result = await uploadProofAction(saleId, form);
      if (!result.ok) return setError(result.message);
      toast.success("Captura de pago cargada.");
      setError("");
      setFile(null);
      setResetKey((key) => key + 1);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <ProofPicker
        key={resetKey}
        file={file}
        onFileChange={(next) => {
          setFile(next);
          setError("");
        }}
        label={url ? "Nueva captura de pago" : "Cargar captura de pago"}
        existing={url ? { saleId, url } : undefined}
      />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {file && (
        <Button type="button" variant="outline" className="self-start" disabled={isPending} onClick={save}>
          {isPending ? "Subiendo…" : "Guardar captura"}
        </Button>
      )}
    </div>
  );
}
