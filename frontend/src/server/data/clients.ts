import type { ClientInput } from "@/lib/schemas/clients";
import { api, apiAll, seg } from "@/server/api-client";
import type { ApiClient } from "@/types/api";

/** Con `sellerId` usa la cartera del vendedor: es el único listado que un Vendedor puede pedir. */
export function listClients(filters: { sellerId?: string } = {}) {
  return apiAll<ApiClient>(filters.sellerId ? `/api/sellers/${seg(filters.sellerId)}/clients` : "/api/clients");
}

export async function createClient(input: ClientInput): Promise<void> {
  await api("/api/clients", { method: "POST", body: input });
}

/** El backend no permite cambiar el vendedor de un cliente. */
export async function updateClient(id: string, { sellerId: _sellerId, ...input }: ClientInput): Promise<void> {
  await api(`/api/clients/${seg(id)}`, { method: "PATCH", body: input });
}
