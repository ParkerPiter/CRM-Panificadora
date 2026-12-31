"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { toast } from "sonner";

import { PAYMENT_NOTICE_KEY } from "@/lib/session-notice";

/** Avisa una vez por inicio de sesión cuántos pedidos pasaron el plazo de pago. */
export function PaymentAlertsNotice({ count }: { count: number }) {
  const router = useRouter();

  React.useEffect(() => {
    if (count === 0 || sessionStorage.getItem(PAYMENT_NOTICE_KEY)) return;
    sessionStorage.setItem(PAYMENT_NOTICE_KEY, "1");
    toast.warning(`${count} ${count === 1 ? "pedido pasó" : "pedidos pasaron"} el plazo de pago`, {
      description: "Revisa las alertas de pago pendiente.",
      action: { label: "Ver", onClick: () => router.push("/dashboard/alertas-pago") },
      duration: 10_000,
    });
  }, [count, router]);

  return null;
}
