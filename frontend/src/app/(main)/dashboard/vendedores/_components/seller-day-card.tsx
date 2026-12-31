"use client";

import Link from "next/link";

import { ChevronDown } from "lucide-react";

import { PaymentStatusBadge, SaleStatusBadge } from "@/components/sales/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatBs, formatUsd } from "@/lib/format";
import type { ApiDailySales } from "@/types/api";

export function SellerDayCard({ day }: { day: ApiDailySales["sellers"][number] }) {
  const { seller, sales, clientsServed } = day;
  const clients = clientsServed.length;

  return (
    <li className="rounded-lg border">
      <Collapsible>
        <div className="flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1 text-sm">
            <h2 className="font-medium break-words">{seller.fullName}</h2>
            <p className="text-muted-foreground">
              {day.totalSalesCount} {day.totalSalesCount === 1 ? "venta" : "ventas"} · {clients}{" "}
              {clients === 1 ? "cliente" : "clientes"}
            </p>
            <p className="tabular-nums">
              {formatUsd(String(day.totalUsd))}
              {day.totalBs > 0 && <span className="text-muted-foreground"> · {formatBs(String(day.totalBs))}</span>}
            </p>
          </div>
          <CollapsibleTrigger asChild>
            <Button
              aria-label={`Ver ventas de ${seller.fullName}`}
              size="icon-lg"
              variant="ghost"
              className="[&[data-state=open]>svg]:rotate-180"
            >
              <ChevronDown className="transition-transform motion-reduce:transition-none" />
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className="flex flex-col gap-3 border-t p-3 text-sm">
          {sales.length === 0 && <p className="text-muted-foreground">Sin ventas este día.</p>}
          <ul className="flex flex-col divide-y">
            {sales.map((sale) => (
              <li key={sale.id} className="flex flex-col gap-1 py-2 first:pt-0 sm:flex-row sm:items-center sm:gap-3">
                <div className="min-w-0 flex-1">
                  <p>
                    {sale.client.name}
                    {sale.saleType === "ADICIONAL" && (
                      <Badge variant="secondary" className="ml-2">
                        Adicional
                      </Badge>
                    )}
                  </p>
                  <p className="text-muted-foreground text-xs break-words">{sale.saleCode}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PaymentStatusBadge status={sale.paymentStatus} />
                  <SaleStatusBadge status={sale.status} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="tabular-nums">{formatUsd(sale.totalUsd)}</span>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboard/ventas/${sale.id}`} aria-label={`Ver venta ${sale.saleCode}`}>
                      Ver
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <Button asChild variant="link" className="self-start px-0">
            <Link href={`/dashboard/cartera?vendedor=${seller.id}`}>Ver su cartera de clientes</Link>
          </Button>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
