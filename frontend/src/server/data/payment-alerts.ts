import type { PaymentAlertInput } from "@/lib/schemas/payment-alerts";
import { api, apiAll } from "@/server/api-client";
import type { ApiPaymentAlertConfig, ApiPendingPayment } from "@/types/api";

export async function getAlertConfig(): Promise<ApiPaymentAlertConfig> {
  return (await api<{ data: ApiPaymentAlertConfig }>("/api/payment-alerts/config")).data;
}

export async function updateAlertConfig(input: PaymentAlertInput): Promise<void> {
  await api("/api/payment-alerts/config", { method: "PATCH", body: input });
}

/** Pedidos sin pagar, del que lleva más días al que menos (o al revés con `sort: "asc"`). */
export function listPendingPayments(filters: { onlyExceeded?: boolean; sort?: "asc" | "desc" } = {}) {
  return apiAll<ApiPendingPayment>("/api/payment-alerts/pending", {
    onlyExceeded: filters.onlyExceeded ? "true" : undefined,
    sort: filters.sort,
  });
}

/** Cuántos pedidos pasaron el plazo. Una sola petición: solo se lee el total. */
export async function countExceeded(): Promise<number> {
  const result = await api<{ meta: { total: number } }>("/api/payment-alerts/pending?per_page=1&onlyExceeded=true");
  return result.meta.total;
}

/** Revisa ahora y avisa por notificación. Solo avisa una vez al día por pedido. */
export async function runAlertCheck(): Promise<{ checkedCount: number; alertedCount: number }> {
  return (await api<{ data: { checkedCount: number; alertedCount: number } }>("/api/payment-alerts/check", { method: "POST" }))
    .data;
}
