import { apiAll } from "@/server/api-client";
import type { ApiSellerRef, ApiUser } from "@/types/api";

/** GET /api/sellers: vendedores activos. Lo pueden pedir Contabilidad y Superadmin. */
export async function listSellers(): Promise<ApiSellerRef[]> {
  const { data } = await apiAll<ApiUser>("/api/sellers");
  return data.map(({ id, fullName, username }) => ({ id, fullName, username }));
}
