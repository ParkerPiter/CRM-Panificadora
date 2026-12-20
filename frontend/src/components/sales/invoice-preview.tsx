"use client";

import { Download, ExternalLink, FileText } from "lucide-react";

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

import { PdfViewer } from "./pdf-viewer";

interface InvoicePreviewProps {
  saleId: string;
  invoiceCode: string;
  /** Versión corta para las tablas. */
  compact?: boolean;
}

/** Vista previa de la Nota de Despacho (el mismo PDF que se descarga) y botón de descarga. */
export function InvoicePreview({ saleId, invoiceCode, compact = false }: InvoicePreviewProps) {
  const base = `/dashboard/ventas/${saleId}/factura`;
  const download = `${base}?descargar=1`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size={compact ? "sm" : "default"}
          aria-label={`Vista previa de la Nota de Despacho ${invoiceCode}`}
        >
          <FileText />
          {compact ? "Nota" : "Vista previa de la Nota de Despacho"}
        </Button>
      </DialogTrigger>
      {/* Pantalla completa en el celular: el PDF necesita todo el ancho para leerse. */}
      <DialogContent className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-3 rounded-none sm:h-[90dvh] sm:w-full sm:max-w-3xl sm:rounded-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>Nota de Despacho {invoiceCode}</DialogTitle>
          <DialogDescription>Usa + y − para acercar. También puedes descargarla.</DialogDescription>
        </DialogHeader>
        <PdfViewer src={base} title={`Nota de Despacho ${invoiceCode}`} />
        <DialogFooter className="gap-2 sm:justify-between">
          <Button asChild variant="outline">
            <a href={base} target="_blank" rel="noreferrer">
              <ExternalLink />
              Abrir en pestaña nueva
            </a>
          </Button>
          <Button asChild>
            <a href={download} download={`${invoiceCode}.pdf`}>
              <Download />
              Descargar Nota de Despacho
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
