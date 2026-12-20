"use client";

import * as React from "react";

import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

const ZOOMS = [1, 1.5, 2, 3];

/**
 * Visor de PDF que dibuja las páginas al ancho disponible. El visor del navegador, incrustado en un
 * iframe, sale diminuto en el celular y en iOS solo muestra la primera página.
 */
export function PdfViewer({ src, title }: { src: string; title: string }) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const pagesRef = React.useRef<HTMLDivElement>(null);
  const [zoomIndex, setZoomIndex] = React.useState(0);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [width, setWidth] = React.useState(0);

  // Ancho del contenedor: se vuelve a dibujar al girar el celular o cambiar el tamaño.
  React.useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setWidth(Math.floor(box.clientWidth)));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const pages = pagesRef.current;
    if (!pages || !width) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const response = await fetch(src);
        if (!response.ok) throw new Error("No disponible");
        const task = pdfjs.getDocument({ data: await response.arrayBuffer() });
        destroy = () => void task.destroy();
        const pdf = await task.promise;
        if (cancelled) return;

        const canvases: HTMLCanvasElement[] = [];
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let number = 1; number <= pdf.numPages; number++) {
          const page = await pdf.getPage(number);
          const base = page.getViewport({ scale: 1 });
          const cssWidth = width * ZOOMS[zoomIndex];
          const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${cssWidth}px`;
          canvas.style.maxWidth = "none";
          canvas.className = "mb-2 bg-white shadow";
          await page.render({ canvas, viewport }).promise;
          if (cancelled) return;
          canvases.push(canvas);
        }
        pages.replaceChildren(...canvases);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [src, width, zoomIndex]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-end gap-2">
        <span className="text-muted-foreground text-xs tabular-nums">{Math.round(ZOOMS[zoomIndex] * 100)}%</span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Alejar"
          disabled={zoomIndex === 0}
          onClick={() => setZoomIndex((index) => index - 1)}
        >
          <Minus />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Acercar"
          disabled={zoomIndex === ZOOMS.length - 1}
          onClick={() => setZoomIndex((index) => index + 1)}
        >
          <Plus />
        </Button>
      </div>
      <div
        ref={boxRef}
        role="document"
        aria-label={title}
        className="bg-muted min-h-0 flex-1 overflow-auto rounded-lg border p-1"
      >
        {status === "loading" && <p className="text-muted-foreground p-4 text-center text-sm">Cargando…</p>}
        {status === "error" && (
          <p role="alert" className="text-destructive p-4 text-center text-sm">
            No se pudo mostrar la vista previa. Usa Descargar o Abrir.
          </p>
        )}
        <div ref={pagesRef} className={status === "ready" ? undefined : "hidden"} />
      </div>
    </div>
  );
}
