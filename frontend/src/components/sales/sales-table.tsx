"use client";

import * as React from "react";

import Link from "next/link";

import type { ColumnDef } from "@tanstack/react-table";
import { Eye, FileText } from "lucide-react";

import { DataTable, type DataTableFilter } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatBs, formatDate, formatUsd, toDateInputValue } from "@/lib/format";
import type { ApiSaleListItem } from "@/types/api";

import { PaymentStatusBadge, SALE_STATUS_META, SaleStatusBadge } from "./status-badges";

const saleColumn: ColumnDef<DataTableFeatures, ApiSaleListItem> = {
  accessorKey: "saleCode",
  header: "Venta",
  cell: ({ row }) => (
    <div className="flex flex-col gap-0.5">
      <span className="font-medium">{row.original.saleCode}</span>
      {row.original.saleType === "ADICIONAL" && <span className="text-muted-foreground text-xs">Adicional</span>}
      {/* En móvil la fecha ya está en la tarjeta cerrada. */}
      <span className="text-muted-foreground text-xs max-md:hidden">{formatDate(row.original.createdAt)}</span>
    </div>
  ),
};

const clientColumn: ColumnDef<DataTableFeatures, ApiSaleListItem> = {
  accessorKey: "clientId",
  header: "Cliente",
  cell: ({ row }) => row.original.client.name,
  filterFn: "equalsString",
};

const sellerColumn: ColumnDef<DataTableFeatures, ApiSaleListItem> = {
  accessorKey: "sellerId",
  header: "Vendedor",
  cell: ({ row }) => row.original.seller.fullName,
  filterFn: "equalsString",
};

const detailColumns: ColumnDef<DataTableFeatures, ApiSaleListItem>[] = [
  {
    accessorKey: "status",
    header: "Estado",
    cell: ({ row }) => <SaleStatusBadge status={row.original.status} />,
    filterFn: "equalsString",
  },
  { id: "invoice", header: "Factura", cell: ({ row }) => row.original.invoice?.invoiceCode ?? "—" },
  {
    id: "total",
    header: "Total",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5 tabular-nums">
        <span>{formatUsd(row.original.totalUsd)}</span>
        <span className="text-muted-foreground text-xs">{formatBs(row.original.totalBs)}</span>
      </div>
    ),
  },
  { id: "payment", header: "Pago", cell: ({ row }) => <PaymentStatusBadge status={row.original.paymentStatus} /> },
  {
    id: "actions",
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => (
      <div className="flex justify-end gap-2">
        {row.original.invoice && (
          <Button asChild variant="outline" size="sm">
            <a
              href={`/dashboard/ventas/${row.original.id}/factura`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Abrir PDF de ${row.original.invoice.invoiceCode}`}
            >
              <FileText />
              PDF
            </a>
          </Button>
        )}
        <Button asChild variant="outline" size="sm">
          <Link href={`/dashboard/ventas/${row.original.id}`} aria-label={`Ver venta ${row.original.saleCode}`}>
            <Eye />
            Ver
          </Link>
        </Button>
      </div>
    ),
  },
];

function renderCardTitle(sale: ApiSaleListItem) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <PaymentStatusBadge status={sale.paymentStatus} />
        <SaleStatusBadge status={sale.status} />
      </div>
      <span>{sale.client.name}</span>
      <span className="text-muted-foreground">{formatDate(sale.createdAt)}</span>
    </>
  );
}

const unique = (entries: [string, string][]) => [...new Map(entries)].map(([value, label]) => ({ value, label }));

interface SalesTableProps {
  sales: ApiSaleListItem[];
  /** Muestra la columna y el filtro por vendedor (roles que ven todas las ventas). */
  showSeller: boolean;
  /** Controles adicionales sobre la tabla. */
  toolbar?: React.ReactNode;
}

export function SalesTable({ sales, showSeller, toolbar }: SalesTableProps) {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const id = React.useId();

  const inRange = React.useMemo(
    () =>
      sales.filter((sale) => {
        const day = toDateInputValue(sale.createdAt);
        return (!from || day >= from) && (!to || day <= to);
      }),
    [sales, from, to],
  );

  const filters: DataTableFilter[] = [
    {
      columnId: "status",
      label: "Estado",
      options: Object.entries(SALE_STATUS_META).map(([value, meta]) => ({ value, label: meta.label })),
    },
    {
      columnId: "clientId",
      label: "Cliente",
      options: unique(sales.map((sale) => [sale.client.id, sale.client.name])),
    },
    ...(showSeller
      ? [
          {
            columnId: "sellerId",
            label: "Vendedor",
            options: unique(sales.map((sale) => [sale.seller.id, sale.seller.fullName])),
          },
        ]
      : []),
  ];

  return (
    <DataTable
      columns={[saleColumn, clientColumn, ...(showSeller ? [sellerColumn] : []), ...detailColumns]}
      data={inRange}
      getRowId={(row) => row.id}
      emptyMessage="No hay ventas con estos filtros."
      cardTitleColumnIds={["status", "payment", "clientId"]}
      renderCardTitle={renderCardTitle}
      filters={filters}
      toolbar={
        <div className="flex flex-col gap-2 px-4">
          {toolbar}
          <div className="flex gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none">
              <Label htmlFor={`${id}-from`}>Desde</Label>
              <Input id={`${id}-from`} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none">
              <Label htmlFor={`${id}-to`}>Hasta</Label>
              <Input id={`${id}-to`} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </div>
          </div>
        </div>
      }
    />
  );
}
