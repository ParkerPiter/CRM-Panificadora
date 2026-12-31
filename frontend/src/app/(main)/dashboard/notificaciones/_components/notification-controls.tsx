"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { markReadAction } from "../actions";

export function MarkReadButton({ id, title }: { id: string; title: string }) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={isPending}
      aria-label={`Marcar como leída: ${title}`}
      onClick={() =>
        startTransition(async () => {
          const result = await markReadAction(id);
          if (!result.ok) toast.error(result.message);
        })
      }
    >
      <Check />
      Marcar leída
    </Button>
  );
}

export function NotificationFilter({ unreadOnly }: { unreadOnly: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  return (
    <div className="flex gap-2">
      <Select
        value={unreadOnly ? "sin-leer" : "todas"}
        onValueChange={(value) =>
          router.replace(`/dashboard/notificaciones${value === "sin-leer" ? "?filtro=sin-leer" : ""}`)
        }
      >
        <SelectTrigger aria-label="Filtrar notificaciones" className="min-w-0 flex-1 sm:w-56 sm:flex-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="sin-leer">Sin leer</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      {/* No hay tiempo real: se actualiza al navegar o con este botón. */}
      <Button variant="outline" disabled={isPending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw className={isPending ? "animate-spin motion-reduce:animate-none" : undefined} />
        Actualizar
      </Button>
    </div>
  );
}
