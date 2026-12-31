/** Sesión real: el backend valida el token y que el usuario siga activo en cada petición. */
import { cache } from "react";

import { redirect } from "next/navigation";

import { ApiError } from "@/lib/api-error";
import { type AppRoute, canAccess } from "@/lib/auth/roles";
import type { SessionUser, UserRole } from "@/types/api";

import { api } from "./api-client";

export const getSession = cache(async (): Promise<{ user: SessionUser }> => {
  try {
    const { data } = await api<{ data: SessionUser }>("/api/auth/me");
    return { user: data };
  } catch (error) {
    // Un servidor caído o saturado no es "sin sesión": se muestra la pantalla de error con reintento.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) redirect("/auth/v1/login");
    throw error;
  }
});

export async function requireAccess(route: AppRoute) {
  const session = await getSession();
  if (!canAccess(session.user.role, route)) redirect("/unauthorized");
  return session;
}

/** Para acciones que no corresponden a una ruta. El backend vuelve a comprobarlo. */
export async function requireRole(...roles: UserRole[]) {
  const session = await getSession();
  if (!roles.includes(session.user.role)) redirect("/unauthorized");
  return session;
}
