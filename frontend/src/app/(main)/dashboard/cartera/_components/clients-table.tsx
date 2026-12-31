"use client";

import Link from "next/link";

import type { ColumnDef } from "@tanstack/react-table";
import { ShoppingCart } from "lucide-react";

import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { ApiClient, ApiCreditLevel, ApiSellerRef } from "@/types/api";

import { ClientDialog } from "./client-dialog";

const clientColumn: ColumnDef<DataTableFeatures, ApiClient> = {
  id: "name",
  accessorFn: (client) => `${client.name} ${client.taxId}`,
  header: "Cliente",
  cell: ({ row }) => (
    <div className="flex flex-col gap-0.5">
      <span className="font-medium">{row.original.name}</span>
      <span className="text-muted-foreground text-xs">{row.original.taxId}</span>
    </div>
  ),
};

const detailColumns: ColumnDef<DataTableFeatures, ApiClient>[] = [
  { accessorKey: "phone", header: "Teléfono", enableGlobalFilter: false },
  { accessorKey: "address", header: "Dirección", enableGlobalFilter: false },
  {
    id: "creditLevel",
    header: "Crédito",
    cell: ({ row }) => {
      const level = row.original.creditLevel;
      return level ? (
        <Badge variant="outline">
          {level.name}
          {level.creditDays === null ? "" : ` · ${level.creditDays} días`}
        </Badge>
      ) : (
        <Badge variant="secondary">Sin nivel</Badge>
      );
    },
  },
];

const sellerColumn: ColumnDef<DataTableFeatures, ApiClient> = {
  accessorKey: "sellerId",
  header: "Vendedor",
  cell: ({ row }) => row.original.seller.fullName,
  filterFn: "equalsString",
  enableGlobalFilter: false,
};

interface ClientsTableProps {
  clients: ApiClient[];
  creditLevels: ApiCreditLevel[];
  /** Contabilidad no registra ventas. */
  canSell: boolean;
  /** Solo para roles que ven toda la cartera: habilita la columna y el filtro por vendedor. */
  sellers?: ApiSellerRef[];
  initialSellerId?: string;
}

export function ClientsTable({ clients, creditLevels, canSell, sellers, initialSellerId }: ClientsTableProps) {
  const actionsColumn: ColumnDef<DataTableFeatures, ApiClient> = {
    id: "actions",
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => (
      <div className="flex justify-end gap-2">
        <ClientDialog client={row.original} creditLevels={creditLevels} />
        {canSell && row.original.isActive && (
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/dashboard/ventas/nueva?cliente=${row.original.id}`}
              aria-label={`Nueva venta para ${row.original.name}`}
            >
              <ShoppingCart />
              Vender
            </Link>
          </Button>
        )}
      </div>
    ),
  };

  return (
    <DataTable
      columns={[clientColumn, ...(sellers ? [sellerColumn] : []), ...detailColumns, actionsColumn]}
      data={clients}
      getRowId={(row) => row.id}
      emptyMessage="No hay clientes en esta cartera."
      searchPlaceholder="Buscar por nombre o RIF"
      initialFilters={initialSellerId ? [{ id: "sellerId", value: initialSellerId }] : []}
      filters={
        sellers
          ? [
              {
                columnId: "sellerId",
                label: "Vendedor",
                options: sellers.map((seller) => ({ value: seller.id, label: seller.fullName })),
              },
            ]
          : []
      }
    />
  );
}
