import { api, apiAll, seg } from "@/server/api-client";
import type { CreateUserInput, UpdateUserInput } from "@/lib/schemas/users";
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

export async function updateUser(id: string, input: UpdateUserInput): Promise<void> {
  await api(`/api/users/${seg(id)}`, { method: "PATCH", body: input });
}

export async function reactivateUser(id: string): Promise<void> {
  await api(`/api/users/${seg(id)}/reactivate`, { method: "POST" });
}

/** Devuelve la clave temporal: el backend no la guarda, solo se puede ver esta vez. */
export async function resetUserPassword(id: string): Promise<string> {
  const { data } = await api<{ data: { temporaryPassword: string } }>(`/api/users/${seg(id)}/reset-password`, {
    method: "POST",
  });
  return data.temporaryPassword;
}
