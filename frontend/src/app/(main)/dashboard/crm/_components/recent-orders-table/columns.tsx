import Link from "next/link";

import type { ColumnDef } from "@tanstack/react-table";
import { Subscribe } from "@tanstack/react-table";
import { MoreHorizontal } from "lucide-react";

import { PaymentStatusBadge, SaleStatusBadge } from "@/components/sales/status-badges";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatDate, formatUsd } from "@/lib/format";
import type { ApiSaleListItem } from "@/types/api";

import type { OrderFilter } from "./schema";

function matchesFilter(sale: ApiSaleListItem, filter: OrderFilter) {
  if (filter === "Por aprobar") return sale.status === "PENDIENTE_APROBACION";
  if (filter === "Por pagar") return sale.paymentStatus === "PENDIENTE_PAGO";
  if (filter === "Vencidas") return sale.paymentStatus === "VENCIDA";
  if (filter === "Devoluciones") return sale.hasReturn;
  return true;
}

export const recentOrdersColumns: ColumnDef<DataTableFeatures, ApiSaleListItem>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <div className="w-10">
        <Subscribe
          source={table.atoms.rowSelection}
          selector={() =>
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected() && "indeterminate")
          }
        >
          {(checked) => (
            <Checkbox
              aria-label="Seleccionar todas las ventas"
              checked={checked}
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            />
          )}
        </Subscribe>
      </div>
    ),
    cell: ({ row }) => (
      <div className="w-10">
        <Subscribe source={row.table.atoms.rowSelection} selector={(selection) => Boolean(selection?.[row.id])}>
          {(checked) => (
            <Checkbox
              aria-label={`Seleccionar venta ${row.original.saleCode}`}
              checked={checked}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
            />
          )}
        </Subscribe>
      </div>
    ),
    enableHiding: false,
    enableSorting: false,
  },
  {
    accessorKey: "saleCode",
    header: "Venta",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <div className="leading-none font-medium">{row.original.saleCode}</div>
        <div className="text-muted-foreground text-xs">{row.original.saleType === "ADICIONAL" ? "Adicional" : "Regular"}</div>
      </div>
    ),
    enableHiding: false,
  },
  {
    id: "customer",
    header: "Cliente",
    cell: ({ row }) => row.original.client.name,
  },
  {
    id: "statusSummary",
    header: "Estado",
    cell: ({ row }) => (
      <div className="flex flex-wrap items-center gap-2">
        <PaymentStatusBadge status={row.original.paymentStatus} />
        <SaleStatusBadge status={row.original.status} />
      </div>
    ),
    filterFn: (row, _columnId, value) => matchesFilter(row.original, value as OrderFilter),
  },
  {
    id: "total",
    header: () => <div className="w-28">Total</div>,
    cell: ({ row }) => <div className="w-28 tabular-nums">{formatUsd(row.original.totalUsd)}</div>,
  },
  {
    accessorKey: "createdAt",
    header: () => <div className="w-32">Fecha</div>,
    cell: ({ row }) => <div className="text-muted-foreground w-32">{formatDate(row.original.createdAt)}</div>,
  },
  {
    id: "actions",
    header: () => <div className="flex w-full justify-end">Acciones</div>,
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="flex w-full justify-end">
            <Button aria-label="Abrir acciones de la venta" size="icon-sm" variant="ghost">
              <MoreHorizontal />
            </Button>
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuLabel>Acciones</DropdownMenuLabel>
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/ventas/${row.original.id}`}>Ver venta</Link>
            </DropdownMenuItem>
            <DropdownMenuItem>Contactar cliente</DropdownMenuItem>
            <DropdownMenuItem>Copiar código</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
    enableHiding: false,
    enableSorting: false,
  },
];
