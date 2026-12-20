"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PendingFiltersProps {
  onlyExceeded: boolean;
  sort: "asc" | "desc";
}

export function PendingFilters({ onlyExceeded, sort }: PendingFiltersProps) {
  const router = useRouter();

  const go = (next: Partial<PendingFiltersProps>) => {
    const params = new URLSearchParams();
    const merged = { onlyExceeded, sort, ...next };
    if (merged.onlyExceeded) params.set("vencidas", "1");
    if (merged.sort === "asc") params.set("orden", "asc");
    const query = params.toString();
    router.replace(`/dashboard/alertas-pago${query ? `?${query}` : ""}`);
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Select value={onlyExceeded ? "vencidas" : "todas"} onValueChange={(value) => go({ onlyExceeded: value === "vencidas" })}>
        <SelectTrigger aria-label="Filtrar pedidos" className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="todas">Todos los pendientes</SelectItem>
            <SelectItem value="vencidas">Solo los que pasaron el plazo</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={sort} onValueChange={(value) => go({ sort: value as "asc" | "desc" })}>
        <SelectTrigger aria-label="Ordenar pedidos" className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="desc">Más días primero</SelectItem>
            <SelectItem value="asc">Menos días primero</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
