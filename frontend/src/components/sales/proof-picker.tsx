"use client";

import * as React from "react";

import { Check, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PROOF_ACCEPT, proofError } from "@/lib/proof";

import { ProofPreview } from "./proof-preview";

interface ProofPickerProps {
  /** Archivo elegido (el padre lo envía al guardar). Solo recibe archivos válidos. */
  file: File | null;
  onFileChange: (file: File | null) => void;
  label: string;
  /** Comprobante que la venta ya tiene guardado. */
  existing?: { saleId: string; url: string | null };
}

/** Selector de captura de pago con vista previa; si ya hay una guardada permite cambiarla. */
export function ProofPicker({ file, onFileChange, label, existing }: ProofPickerProps) {
  const id = React.useId();
  const [changing, setChanging] = React.useState(false);
  const [error, setError] = React.useState("");
  const [localUrl, setLocalUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!file?.type.startsWith("image/")) {
      setLocalUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const showSaved = existing && !changing;

  return (
    <Field className="gap-2" data-invalid={Boolean(error)}>
      {showSaved ? (
        <>
          <p className="flex items-center gap-2 text-sm font-medium">
            <Check className="size-4 shrink-0 text-green-600" aria-hidden="true" />
            Captura de pago ya cargada
          </p>
          <ProofPreview saleId={existing.saleId} url={existing.url} />
          <Button type="button" variant="outline" className="self-start" onClick={() => setChanging(true)}>
            Cambiar captura
          </Button>
        </>
      ) : (
        <>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            id={id}
            type="file"
            accept={PROOF_ACCEPT}
            className="h-auto py-2"
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              const chosen = event.target.files?.[0] ?? null;
              const problem = chosen ? proofError(chosen) : null;
              setError(problem ?? "");
              onFileChange(problem ? null : chosen);
              if (problem) event.target.value = "";
            }}
          />
          <FieldDescription>JPG, PNG o PDF de hasta 5 MB.</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
          {file && (
            <div className="flex flex-col gap-2">
              {localUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={localUrl}
                  alt="Vista previa de la captura"
                  className="bg-muted max-h-96 w-full max-w-sm self-start rounded-lg border object-contain"
                />
              ) : (
                <p className="flex items-center gap-2 text-sm">
                  <FileText className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-all">{file.name}</span>
                </p>
              )}
            </div>
          )}
          {existing && (
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              onClick={() => {
                setChanging(false);
                setError("");
                onFileChange(null);
              }}
            >
              Conservar la captura actual
            </Button>
          )}
        </>
      )}
    </Field>
  );
}
