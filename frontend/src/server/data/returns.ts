import type { ReturnPayload } from "@/lib/schemas/returns";
import { api, apiAll, seg } from "@/server/api-client";
import type { ApiEligibleSale, ApiReturn } from "@/types/api";

export function listReturns() {
  return apiAll<ApiReturn>("/api/returns");
}

export async function listEligibleSales(clientId: string): Promise<ApiEligibleSale[]> {
  return (await api<{ data: ApiEligibleSale[] }>(`/api/clients/${seg(clientId)}/return-eligible-sales`)).data;
}

export async function createReturn(payload: ReturnPayload): Promise<void> {
  await api("/api/returns", { method: "POST", body: payload });
}

export async function reviewReturn(id: string): Promise<void> {
  await api(`/api/returns/${seg(id)}/review`, { method: "PATCH" });
}
