"use client";

import * as React from "react";

import { type ColumnDef, type ColumnFiltersState, type PaginationState, type RowData, useTable } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { DataCards } from "@/components/data-table/data-cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { type DataTableFeatures, dataTableFeatures } from "@/lib/data-table-features";

const ALL_VALUE = "all";
const PAGE_SIZE = 10;
// Las acciones quedan a la vista aunque la tabla sea más ancha que la pantalla.
const stickyClass = (columnId: string) => (columnId === "actions" ? "bg-card sticky right-0" : undefined);

export interface DataTableFilter {
  /** Id de la columna; su valor se compara de forma exacta. */
  columnId: string;
  label: string;
  options: { value: string; label: string }[];
}

interface DataTableProps<TRow extends RowData> {
  columns: ColumnDef<DataTableFeatures, TRow>[];
  data: TRow[];
  getRowId: (row: TRow) => string;
  filters?: DataTableFilter[];
  emptyMessage: string;
  /** Si se indica, muestra una búsqueda sobre las columnas de texto. */
  searchPlaceholder?: string;
  /** Columnas visibles en la tarjeta cerrada (móvil); por defecto, la primera. */
  cardTitleColumnIds?: string[];
  /** Contenido propio de la tarjeta cerrada (móvil). */
  renderCardTitle?: (row: TRow) => React.ReactNode;
  /** Controles propios (por ejemplo, fechas) que se muestran sobre los filtros. */
  toolbar?: React.ReactNode;
  /** Filtros ya aplicados al abrir la vista (por ejemplo, desde un enlace). */
  initialFilters?: ColumnFiltersState;
}

export function DataTable<TRow extends RowData>({
  columns,
  data,
  getRowId,
  filters = [],
  emptyMessage,
  searchPlaceholder,
  cardTitleColumnIds,
  renderCardTitle,
  toolbar,
  initialFilters = [],
}: DataTableProps<TRow>) {
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(initialFilters);
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });

  const [globalFilter, setGlobalFilter] = React.useState("");

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    state: { columnFilters, pagination, globalFilter },
    globalFilterFn: "includesString",
    onGlobalFilterChange: setGlobalFilter,
    getRowId,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
  });

  const total = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());

  // Si los datos se reducen (por un filtro externo o una baja), vuelve a la primera página.
  React.useEffect(() => {
    if (pagination.pageIndex >= pageCount) setPagination((current) => ({ ...current, pageIndex: 0 }));
  }, [pagination.pageIndex, pageCount]);

  return (
    <div className="flex flex-col gap-4">
      {toolbar}
      {(searchPlaceholder || filters.length > 0) && (
        <div className="flex flex-col gap-2 px-4 sm:flex-row sm:flex-wrap">
          {searchPlaceholder && (
            <Input
              type="search"
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              className="w-full sm:w-72"
              value={globalFilter}
              onChange={(event) => {
                table.setGlobalFilter(event.target.value);
                table.setPageIndex(0);
              }}
            />
          )}
          {filters.map((filter) => (
            <Select
              key={filter.columnId}
              value={(table.getColumn(filter.columnId)?.getFilterValue() as string | undefined) ?? ALL_VALUE}
              onValueChange={(value) => {
                table.getColumn(filter.columnId)?.setFilterValue(value === ALL_VALUE ? undefined : value);
                table.setPageIndex(0);
              }}
            >
              <SelectTrigger aria-label={filter.label} className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>{filter.label}: todos</SelectItem>
                  {filter.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ))}
        </div>
      )}

      <DataCards
        table={table}
        emptyMessage={emptyMessage}
        titleColumnIds={cardTitleColumnIds}
        renderTitle={renderCardTitle}
      />

      <div className="hidden overflow-x-auto md:block">
        <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
          <TableHeader className="border-t">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className={stickyClass(header.column.id)}>
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={stickyClass(cell.column.id)}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell className="h-24 text-center" colSpan={table.getVisibleLeafColumns().length}>
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-4 px-4">
        <p className="text-muted-foreground text-sm">
          {total} {total === 1 ? "registro" : "registros"}
        </p>
        <div className="flex items-center gap-2">
          <Button
            aria-label="Página anterior"
            size="icon-sm"
            variant="outline"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft />
          </Button>
          <span className="text-sm tabular-nums">
            {pagination.pageIndex + 1} / {pageCount}
          </span>
          <Button
            aria-label="Página siguiente"
            size="icon-sm"
            variant="outline"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
