import { api, apiAll, seg } from "@/server/api-client";
import type { ApiInventoryMovement, ApiRealtimeStock, MovementType } from "@/types/api";

export async function loadStock(input: {
  productId: string;
  quantityDelta: number;
  movementType: MovementType;
  notes?: string;
}): Promise<void> {
  await api("/api/inventory/load", {
    method: "POST",
    body: { ...input, productId: seg(input.productId), notes: input.notes || undefined },
  });
}

export function listMovements() {
  return apiAll<ApiInventoryMovement>("/api/inventory/movements");
}

/** Solo productos activos y sin paginar. */
export function getRealtimeStock() {
  return api<{ data: ApiRealtimeStock[] }>("/api/inventory/realtime");
}
