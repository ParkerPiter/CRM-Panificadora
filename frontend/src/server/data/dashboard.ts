import { api } from "@/server/api-client";
import type { ApiClientsSummary, ApiDashboardSummary } from "@/types/api";

export async function getDashboardSummary(): Promise<ApiDashboardSummary> {
  return (await api<{ data: ApiDashboardSummary }>("/api/dashboard/summary")).data;
}

/** Clientes por tipo de documento (factura fiscal o nota de despacho) y condición de pago. */
export async function getClientsSummary(): Promise<ApiClientsSummary> {
  return (await api<{ data: ApiClientsSummary }>("/api/dashboard/clients-summary")).data;
}
