"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { DataTable, type DataTableFilter } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatUsdPrice } from "@/lib/format";
import { isLowStock } from "@/lib/stock";
import type { ApiProduct } from "@/types/api";

import { ProductDialog } from "./product-dialog";

const isLow = (product: ApiProduct) => isLowStock(Number(product.currentStock), Number(product.minStockAlert));

const filters: DataTableFilter[] = [
  {
    columnId: "status",
    label: "Estado",
    options: [
      { value: "activo", label: "Activos" },
      { value: "inactivo", label: "Inactivos" },
    ],
  },
  {
    columnId: "stock",
    label: "Stock",
    options: [
      { value: "bajo", label: "Stock bajo" },
      { value: "suficiente", label: "Suficiente" },
    ],
  },
];

const columns: ColumnDef<DataTableFeatures, ApiProduct>[] = [
  {
    id: "name",
    accessorFn: (product) => `${product.name} ${product.sku}`,
    header: "Producto",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-medium">{row.original.name}</span>
        <span className="text-muted-foreground text-xs">{row.original.sku}</span>
      </div>
    ),
  },
  {
    accessorKey: "unitPriceUsd",
    header: "Precio",
    enableGlobalFilter: false,
    cell: ({ row }) => <span className="tabular-nums">{formatUsdPrice(row.original.unitPriceUsd)}</span>,
  },
  {
    accessorKey: "taxRate",
    header: "IVA",
    enableGlobalFilter: false,
    cell: ({ row }) => <span className="tabular-nums">{Number(row.original.taxRate)}%</span>,
  },
  {
    id: "stock",
    accessorFn: (product) => (isLow(product) ? "bajo" : "suficiente"),
    header: "Stock",
    filterFn: "equalsString",
    enableGlobalFilter: false,
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <span className="tabular-nums">{Number(row.original.currentStock)}</span>
        {isLow(row.original) && <Badge variant="destructive">Bajo</Badge>}
      </div>
    ),
  },
  {
    id: "status",
    accessorFn: (product) => (product.isActive ? "activo" : "inactivo"),
    header: "Estado",
    filterFn: "equalsString",
    enableGlobalFilter: false,
    cell: ({ row }) => (
      <Badge variant={row.original.isActive ? "secondary" : "outline"}>
        {row.original.isActive ? "Activo" : "Inactivo"}
      </Badge>
    ),
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => <ProductDialog product={row.original} />,
  },
];

export function ProductsTable({ products }: { products: ApiProduct[] }) {
  return (
    <DataTable
      columns={columns}
      data={products}
      getRowId={(row) => row.id}
      filters={filters}
      searchPlaceholder="Buscar por nombre o SKU"
      emptyMessage="Ningún producto coincide. Cambia la búsqueda o los filtros."
    />
  );
}
