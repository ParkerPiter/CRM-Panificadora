"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DayPicker({ date }: { date: string }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="day">Día</Label>
      <Input
        id="day"
        type="date"
        className="w-full sm:w-56"
        defaultValue={date}
        aria-busy={isPending}
        onChange={(event) => {
          const next = event.target.value;
          if (next) startTransition(() => router.replace(`/dashboard/vendedores?fecha=${next}`));
        }}
      />
    </div>
  );
}
