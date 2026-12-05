import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toDateInputValue } from "@/lib/format";
import { getDailySales } from "@/server/data/sales";
import { requireAccess } from "@/server/session";

import { DayPicker } from "./_components/date-picker";
import { SellerDayCard } from "./_components/seller-day-card";

export const metadata: Metadata = { title: "Vendedores | Panificadora Santa Cruz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  await requireAccess("/dashboard/vendedores");
  const { fecha } = await searchParams;
  const requested = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(Date.parse(fecha)) ? fecha : undefined;
  // shortcut: el backend cuenta el día en UTC; las ventas hechas después de las 8 p. m. caen en el siguiente.
  const date = requested ?? toDateInputValue(new Date().toISOString());
  const day = await getDailySales(date);

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-xl">Vendedores</CardTitle>
        <CardDescription>Actividad del día y clientes atendidos por cada vendedor.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DayPicker key={date} date={date} />
        {day.sellers.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">Ningún vendedor registró ventas ese día.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {day.sellers.map((entry) => (
              <SellerDayCard key={entry.seller.id} day={entry} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
