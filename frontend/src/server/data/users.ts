import { api, apiAll, seg } from "@/server/api-client";
import type { CreateUserInput } from "@/lib/schemas/users";
import type { ApiUser, UserRole } from "@/types/api";

/** GET /api/users (solo Superadmin) — por defecto solo usuarios activos. */
export function listUsers(filters: { role?: UserRole; includeInactive?: boolean } = {}) {
  return apiAll<ApiUser>("/api/users", {
    role: filters.role,
    includeInactive: filters.includeInactive ? "true" : undefined,
  });
}

export async function createUser(input: CreateUserInput): Promise<void> {
  await api("/api/users", { method: "POST", body: input });
}

/** Baja lógica. */
export async function deactivateUser(id: string): Promise<void> {
  await api(`/api/users/${seg(id)}`, { method: "DELETE" });
}
