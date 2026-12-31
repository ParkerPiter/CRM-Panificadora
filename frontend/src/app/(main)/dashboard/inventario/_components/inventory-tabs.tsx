"use client";

import * as React from "react";

import type { ColumnDef } from "@tanstack/react-table";

import { DataTable, type DataTableFilter } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatDate, toDateInputValue } from "@/lib/format";
import type { ApiInventoryMovement, ApiRealtimeStock, MovementType } from "@/types/api";

import { StockLoadDialog } from "./stock-load-dialog";

const MOVEMENT_LABELS: Record<MovementType, string> = {
  CARGA_INICIAL: "Carga inicial",
  REABASTECIMIENTO: "Reabastecimiento",
  VENTA_APROBADA: "Venta aprobada",
  ADICIONAL_APROBADO: "Adicional aprobado",
  DEVOLUCION: "Devolución",
  AJUSTE_MANUAL: "Ajuste manual",
  REVERSION: "Reversión",
};

function getStockColumns(stock: ApiRealtimeStock[], canLoad: boolean): ColumnDef<DataTableFeatures, ApiRealtimeStock>[] {
  const columns: ColumnDef<DataTableFeatures, ApiRealtimeStock>[] = [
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
      accessorKey: "currentStock",
      header: "Existencia",
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="tabular-nums">{row.original.currentStock}</span>
          {row.original.isLowStock && <Badge variant="destructive">Bajo</Badge>}
        </div>
      ),
    },
    {
      accessorKey: "minStockAlert",
      header: "Mínimo",
      enableGlobalFilter: false,
      cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{row.original.minStockAlert}</span>,
    },
  ];
  if (canLoad) {
    columns.push({
      id: "actions",
      header: () => <span className="sr-only">Acciones</span>,
      cell: ({ row }) => <StockLoadDialog products={stock} productId={row.original.id} />,
    });
  }
  return columns;
}

const movementColumns: ColumnDef<DataTableFeatures, ApiInventoryMovement>[] = [
  {
    accessorKey: "createdAt",
    header: "Fecha",
    cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.createdAt)}</span>,
  },
  {
    accessorKey: "productId",
    header: "Producto",
    filterFn: "equalsString",
    cell: ({ row }) => <span className="font-medium">{row.original.product.name}</span>,
  },
  {
    accessorKey: "movementType",
    header: "Tipo",
    filterFn: "equalsString",
    cell: ({ row }) => MOVEMENT_LABELS[row.original.movementType],
  },
  {
    accessorKey: "quantityDelta",
    header: "Cantidad",
    cell: ({ row }) => {
      const delta = Number(row.original.quantityDelta);
      return <span className="tabular-nums">{delta > 0 ? `+${delta}` : delta}</span>;
    },
  },
  {
    id: "stock",
    header: "Stock",
    cell: ({ row }) => (
      <span className="text-muted-foreground tabular-nums">
        {Number(row.original.previousStock)} → {Number(row.original.newStock)}
      </span>
    ),
  },
  {
    id: "creator",
    header: "Registró",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span>{row.original.creator.fullName}</span>
        {row.original.notes && <span className="text-muted-foreground text-xs">{row.original.notes}</span>}
      </div>
    ),
  },
];

function Movements({ movements }: { movements: ApiInventoryMovement[] }) {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const inRange = React.useMemo(
    () =>
      movements.filter((movement) => {
        const day = toDateInputValue(movement.createdAt);
        return (!from || day >= from) && (!to || day <= to);
      }),
    [movements, from, to],
  );

  const filters: DataTableFilter[] = [
    {
      columnId: "productId",
      label: "Producto",
      options: [...new Map(movements.map((m) => [m.productId, m.product.name]))].map(([value, label]) => ({
        value,
        label,
      })),
    },
    {
      columnId: "movementType",
      label: "Tipo",
      options: Object.entries(MOVEMENT_LABELS).map(([value, label]) => ({ value, label })),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 px-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none">
          <Label htmlFor="movements-from">Desde</Label>
          <Input id="movements-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none">
          <Label htmlFor="movements-to">Hasta</Label>
          <Input id="movements-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
      </div>
      <DataTable
        columns={movementColumns}
        cardTitleColumnIds={["productId", "createdAt"]}
        data={inRange}
        getRowId={(row) => row.id}
        filters={filters}
        emptyMessage="No hay movimientos con esos filtros."
      />
    </div>
  );
}

export function InventoryTabs({
  stock,
  movements,
  canLoad,
}: {
  stock: ApiRealtimeStock[];
  movements: ApiInventoryMovement[];
  canLoad: boolean;
}) {
  const stockColumns = React.useMemo(() => getStockColumns(stock, canLoad), [stock, canLoad]);

  return (
    <Tabs defaultValue="existencias" className="gap-4">
      <TabsList className="mx-4">
        <TabsTrigger value="existencias">Existencias</TabsTrigger>
        <TabsTrigger value="movimientos">Movimientos</TabsTrigger>
      </TabsList>
      <TabsContent value="existencias">
        <DataTable
          columns={stockColumns}
          data={stock}
          getRowId={(row) => row.id}
          searchPlaceholder="Buscar por nombre o SKU"
          emptyMessage="Ningún producto activo coincide."
        />
      </TabsContent>
      <TabsContent value="movimientos">
        <Movements movements={movements} />
      </TabsContent>
    </Tabs>
  );
}
