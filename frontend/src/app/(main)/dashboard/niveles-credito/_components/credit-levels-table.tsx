"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { ApiCreditLevel } from "@/types/api";

import { CreditLevelDialog } from "./credit-level-dialog";

type CreditLevelRow = ApiCreditLevel & { clientCount: number };

const columns: ColumnDef<DataTableFeatures, CreditLevelRow>[] = [
  {
    accessorKey: "name",
    header: "Nivel",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-medium">{row.original.name}</span>
        <span className="text-muted-foreground text-xs">{row.original.code}</span>
      </div>
    ),
  },
  {
    accessorKey: "creditDays",
    header: "Plazo",
    cell: ({ row }) => {
      const days = row.original.creditDays;
      if (days === null) return <span className="text-muted-foreground">Sin definir</span>;
      return days === 0 ? "Pago inmediato" : `${days} ${days === 1 ? "día" : "días"}`;
    },
  },
  {
    accessorKey: "clientCount",
    header: "Clientes",
    cell: ({ row }) => <span className="tabular-nums">{row.original.clientCount}</span>,
  },
  {
    accessorKey: "isActive",
    header: "Estado",
    cell: ({ row }) => (
      <Badge variant={row.original.isActive ? "secondary" : "outline"}>
        {row.original.isActive ? "Activo" : "Inactivo"}
      </Badge>
    ),
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => <CreditLevelDialog level={row.original} />,
  },
];

export function CreditLevelsTable({ levels }: { levels: CreditLevelRow[] }) {
  return (
    <DataTable columns={columns} data={levels} getRowId={(row) => row.id} emptyMessage="Todavía no hay niveles." />
  );
}
