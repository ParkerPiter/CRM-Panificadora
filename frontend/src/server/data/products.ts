import type { CreateProductInput, UpdateProductInput } from "@/lib/schemas/products";
import { api, apiAll, seg } from "@/server/api-client";
import type { ApiProduct } from "@/types/api";

export function listProducts(filters: { includeInactive?: boolean } = {}) {
  return apiAll<ApiProduct>("/api/products", { includeInactive: filters.includeInactive ? "true" : undefined });
}

/** Si el SKU ya existe el backend ACTUALIZA ese producto; no se envía `isActive` para no reactivarlo. */
export async function createProduct({ isActive: _isActive, sku, ...input }: CreateProductInput): Promise<void> {
  await api("/api/products", { method: "POST", body: { ...input, sku: sku.toUpperCase() } });
}

/** No permite cambiar SKU ni stock. */
export async function updateProduct(id: string, input: UpdateProductInput): Promise<void> {
  await api(`/api/products/${seg(id)}`, { method: "PATCH", body: input });
}
