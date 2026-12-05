"use client";

import Link from "next/link";

import type { ColumnDef } from "@tanstack/react-table";

import { ConfirmAction } from "@/components/confirm-action";
import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatDate } from "@/lib/format";
import type { ApiReturn, ReturnStatus } from "@/types/api";

import { reviewReturnAction } from "../actions";

const STATUS_LABELS: Record<ReturnStatus, string> = {
  REGISTRADA: "Sin revisar",
  REVISADA_CONTABILIDAD: "Revisada",
};

const StatusBadge = ({ status }: { status: ReturnStatus }) => (
  <Badge variant={status === "REGISTRADA" ? "outline" : "secondary"}>{STATUS_LABELS[status]}</Badge>
);

function renderCardTitle(entry: ApiReturn) {
  return (
    <>
      <div>
        <StatusBadge status={entry.status} />
      </div>
      <span>{entry.client.name}</span>
      <span className="text-muted-foreground">{formatDate(entry.createdAt)}</span>
    </>
  );
}

function getColumns(canReview: boolean, showSeller: boolean): ColumnDef<DataTableFeatures, ApiReturn>[] {
  return [
    {
      accessorKey: "returnCode",
      header: "Devolución",
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{row.original.returnCode}</span>
          <span className="text-muted-foreground text-xs max-md:hidden">{formatDate(row.original.createdAt)}</span>
        </div>
      ),
    },
    { id: "client", header: "Cliente", cell: ({ row }) => row.original.client.name },
    ...(showSeller
      ? [
          {
            id: "seller",
            header: "Vendedor",
            cell: ({ row }) => row.original.seller.fullName,
          } satisfies ColumnDef<DataTableFeatures, ApiReturn>,
        ]
      : []),
    {
      id: "sale",
      header: "Venta",
      cell: ({ row }) => (
        <Link href={`/dashboard/ventas/${row.original.sale.id}`} className="underline underline-offset-4">
          {row.original.sale.saleCode}
        </Link>
      ),
    },
    {
      id: "items",
      header: "Productos",
      cell: ({ row }) => (
        <ul>
          {row.original.items.map((item) => (
            <li key={item.id}>
              {Number(item.quantity)} × {item.product.name}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: "reason",
      header: "Motivo",
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span>{row.original.reason === "CAMBIO_POR_FRESCURA" ? "Cambio por frescura" : row.original.reason}</span>
          {row.original.notes && <span className="text-muted-foreground text-xs">{row.original.notes}</span>}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Estado",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
      filterFn: "equalsString",
    },
    ...(canReview
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Acciones</span>,
            cell: ({ row }) =>
              row.original.status === "REGISTRADA" ? (
                <ConfirmAction
                  size="sm"
                  variant="outline"
                  label="Marcar revisada"
                  aria-label={`Marcar revisada ${row.original.returnCode}`}
                  title={`¿Marcar ${row.original.returnCode} como revisada?`}
                  description="Confirma que Contabilidad ya la verificó contra el inventario."
                  success="Devolución revisada."
                  action={() => reviewReturnAction(row.original.id)}
                />
              ) : null,
          } satisfies ColumnDef<DataTableFeatures, ApiReturn>,
        ]
      : []),
  ];
}

interface ReturnsTableProps {
  returns: ApiReturn[];
  canReview: boolean;
  showSeller: boolean;
}

export function ReturnsTable({ returns, canReview, showSeller }: ReturnsTableProps) {
  return (
    <DataTable
      columns={getColumns(canReview, showSeller)}
      data={returns}
      getRowId={(row) => row.id}
      emptyMessage="No hay devoluciones registradas."
      cardTitleColumnIds={["status", "client"]}
      renderCardTitle={renderCardTitle}
      filters={[
        {
          columnId: "status",
          label: "Estado",
          options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
        },
      ]}
    />
  );
}
