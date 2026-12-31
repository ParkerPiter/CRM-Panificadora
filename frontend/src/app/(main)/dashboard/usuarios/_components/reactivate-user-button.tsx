"use client";

import * as React from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { reactivateUserAction } from "../actions";

export function ReactivateUserButton({ userId, fullName }: { userId: string; fullName: string }) {
  const [isPending, startTransition] = React.useTransition();

  const onClick = () => {
    startTransition(async () => {
      const result = await reactivateUserAction(userId);
      if (result.ok) toast.success(`${fullName} volvió a estar activo.`);
      else toast.error(result.message);
    });
  };

  return (
    <Button variant="outline" size="sm" disabled={isPending} onClick={onClick} aria-label={`Reactivar a ${fullName}`}>
      {isPending ? "Reactivando…" : "Reactivar"}
    </Button>
  );
}
