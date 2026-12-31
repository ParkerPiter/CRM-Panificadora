"use client";

import { Expand, ExternalLink, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { PdfViewer } from "./pdf-viewer";

/** Comprobante ya guardado: miniatura que al tocarla se abre en un modal a tamaño completo. */
export function ProofPreview({ saleId, url }: { saleId: string; url: string | null }) {
  const href = `/dashboard/ventas/${saleId}/comprobante`;
  const isPdf = /\.pdf(\?|$)/i.test(url ?? "");

  return (
    <Dialog>
      <DialogTrigger asChild>
        {isPdf ? (
          <Button variant="outline" className="w-fit">
            <FileText />
            Ver comprobante (PDF)
          </Button>
        ) : (
          <button
            type="button"
            aria-label="Ampliar la captura de pago"
            className="group bg-muted focus-visible:ring-ring relative block w-full max-w-sm overflow-hidden rounded-lg border outline-none focus-visible:ring-2"
          >
            {/* Va por la ruta de la venta (con sesión); next/image no aporta nada con una imagen privada. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={href} alt="Captura de pago" loading="lazy" className="h-80 w-full object-cover object-top" />
            <span className="bg-background/90 absolute right-2 bottom-2 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium shadow">
              <Expand className="size-3.5" aria-hidden="true" />
              Toca para ampliar
            </span>
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-3 rounded-none pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:h-[90dvh] sm:w-full sm:max-w-3xl sm:rounded-xl sm:py-4">
        <DialogHeader className="pr-8">
          <DialogTitle>Captura de pago</DialogTitle>
          <DialogDescription className="sr-only">Comprobante de pago subido por el vendedor.</DialogDescription>
        </DialogHeader>
        {isPdf ? (
          <PdfViewer src={href} title="Comprobante de pago" />
        ) : (
          <div className="bg-muted min-h-0 flex-1 overflow-auto rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={href} alt="Captura de pago ampliada" className="mx-auto h-auto w-full max-w-2xl" />
          </div>
        )}
        <Button asChild variant="outline" className="w-full sm:w-fit sm:self-end">
          <a href={href} target="_blank" rel="noreferrer">
            <ExternalLink />
            Abrir en pestaña nueva
          </a>
        </Button>
      </DialogContent>
    </Dialog>
  );
}
