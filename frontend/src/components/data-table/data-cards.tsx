"use client";

import type * as React from "react";

import type { ReactTable, RowData } from "@tanstack/react-table";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { DataTableFeatures } from "@/lib/data-table-features";

interface DataCardsProps<TRow extends RowData> {
  table: ReactTable<DataTableFeatures, TRow>;
  emptyMessage: string;
  /** Columnas visibles con la tarjeta cerrada; por defecto, la primera. */
  titleColumnIds?: string[];
  /** Contenido propio de la tarjeta cerrada; las columnas de `titleColumnIds` no se repiten al abrirla. */
  renderTitle?: (row: TRow) => React.ReactNode;
}

/**
 * Versión móvil de una tabla: una tarjeta desplegable por fila, sin scroll horizontal.
 * Las columnas `select` y `actions` tienen un lugar propio; el resto se lista como etiqueta y valor.
 */
export function DataCards<TRow extends RowData>({ table, emptyMessage, titleColumnIds, renderTitle }: DataCardsProps<TRow>) {
  const rows = table.getRowModel().rows;
  const headers = new Map(table.getFlatHeaders().map((header) => [header.column.id, header]));

  if (!rows.length) {
    return <p className="border-y px-4 py-8 text-center text-sm md:hidden">{emptyMessage}</p>;
  }

  return (
    <ul className="flex flex-col gap-2 px-4 md:hidden">
      {rows.map((row) => {
        const cells = row.getVisibleCells();
        const select = cells.find((cell) => cell.column.id === "select");
        const actions = cells.find((cell) => cell.column.id === "actions");
        const data = cells.filter((cell) => cell !== select && cell !== actions);
        const titleIds = titleColumnIds ?? [data[0]?.column.id];
        const title = titleIds.flatMap((id) => data.find((cell) => cell.column.id === id) ?? []);
        const details = data.filter((cell) => !title.includes(cell));

        return (
          <li key={row.id} className="rounded-lg border">
            <Collapsible>
              <div className="flex items-center gap-3 p-3">
                {select && (
                  <div className="shrink-0 *:w-auto">
                    <table.FlexRender cell={select} />
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm break-words">
                  {renderTitle
                    ? renderTitle(row.original)
                    : title.map((cell) => (
                        <div key={cell.id}>
                          <table.FlexRender cell={cell} />
                        </div>
                      ))}
                </div>
                <CollapsibleTrigger asChild>
                  <Button
                    aria-label="Ver detalles"
                    size="icon-lg"
                    variant="ghost"
                    className="[&[data-state=open]>svg]:rotate-180"
                  >
                    <ChevronDown className="transition-transform motion-reduce:transition-none" />
                  </Button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="border-t p-3">
                <dl className="flex flex-col gap-2 text-sm">
                  {details.map((cell) => {
                    const header = headers.get(cell.column.id);
                    return (
                      <div key={cell.id} className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground shrink-0 *:w-auto">
                          {header && <table.FlexRender header={header} />}
                        </dt>
                        <dd className="flex min-w-0 justify-end text-right break-words *:w-auto">
                          <table.FlexRender cell={cell} />
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                {actions && (
                  <div className="mt-3 flex justify-end empty:hidden">
                    <table.FlexRender cell={actions} />
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>
          </li>
        );
      })}
    </ul>
  );
}
