import type { SalePayload } from "@/lib/schemas/sales";
import { api, apiAll, seg } from "@/server/api-client";
import type { ApiDailySales, ApiSaleDetail, ApiSaleListItem, InvoiceType } from "@/types/api";

export interface SaleQuery {
  from?: string;
  to?: string;
  productId?: string;
  clientId?: string;
}

/** Un Vendedor solo recibe sus propias ventas: lo filtra el backend. */
export function listSales(query: SaleQuery = {}) {
  return apiAll<ApiSaleListItem>("/api/sales", { ...query });
}

export async function getSale(id: string): Promise<ApiSaleDetail> {
  return (await api<{ data: ApiSaleDetail }>(`/api/sales/${seg(id)}`)).data;
}

export async function createSale(payload: SalePayload & { paymentProofUrl?: string }): Promise<{ id: string }> {
  return (await api<{ data: { id: string } }>("/api/sales", { method: "POST", body: payload })).data;
}

/** Solo si está habilitada para edición; la venta vuelve a "Por aprobar". */
export async function updateSale(
  id: string,
  { clientId: _clientId, ...payload }: SalePayload & { paymentProofUrl?: string },
): Promise<void> {
  await api(`/api/sales/${seg(id)}`, { method: "PATCH", body: payload });
}

/** También marca la venta como pagada. */
export async function uploadProof(id: string, file: File): Promise<void> {
  const form = new FormData();
  form.set("file", file);
  await api(`/api/sales/${seg(id)}/proof`, { method: "POST", body: form });
}

export async function approveSale(id: string, invoiceType: InvoiceType): Promise<void> {
  await api(`/api/sales/${seg(id)}/approve`, { method: "POST", body: { decision: "APPROVE", invoiceType } });
}

export async function rejectSale(id: string): Promise<void> {
  await api(`/api/sales/${seg(id)}/approve`, { method: "POST", body: { decision: "REJECT" } });
}

export async function requestEdit(saleId: string, reason: string): Promise<void> {
  await api(`/api/sales/${seg(saleId)}/edit-request`, { method: "POST", body: { reason } });
}

export async function decideEdit(requestId: string, decision: "APROBADA" | "DENEGADA"): Promise<void> {
  await api(`/api/edit-requests/${seg(requestId)}/decision`, { method: "PATCH", body: { decision } });
}

/** Vendedor (solo lo suyo), Contabilidad y Superadmin. Solo ventas aprobadas; se puede repetir. */
export async function confirmDelivery(id: string): Promise<void> {
  await api(`/api/sales/${seg(id)}/deliver`, { method: "POST" });
}

export async function getDailySales(date: string): Promise<ApiDailySales> {
  return (await api<{ data: ApiDailySales }>(`/api/sales/daily-by-seller?date=${encodeURIComponent(date)}`)).data;
}
