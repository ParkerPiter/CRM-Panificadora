"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { cn } from "cn";

import { Button } from "@/components/ui/button";

export function ErrorScreen({ reset, className }: { reset: () => void; className?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // `reset` solo vuelve a pintar; `refresh` vuelve a pedir los datos al servidor.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-3 p-8 text-center", className)}>
      <h1 className="text-lg font-semibold">No se pudo cargar esta pantalla</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        El servidor no respondió como se esperaba. Revisa tu conexión y vuelve a intentarlo en unos segundos.
      </p>
      <Button onClick={retry} disabled={isPending}>
        {isPending ? "Reintentando…" : "Reintentar"}
      </Button>
    </div>
  );
}
