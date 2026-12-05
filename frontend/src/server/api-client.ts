/** Única puerta hacia el backend. Solo para el servidor: usa el token de la cookie httpOnly. */
import { cookies } from "next/headers";

import { ApiError } from "@/lib/api-error";

import { translateError } from "./api-errors";
import { ACCESS_COOKIE, API_URL } from "./auth-tokens";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id que va dentro de la ruta. Impide que un valor como "../x" llame a otro endpoint. */
export function seg(id: string): string {
  if (!UUID.test(id)) throw new ApiError(404, "not_found", "El registro no existe.");
  return id;
}

export interface ApiInit {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: object | FormData;
}

export async function apiFetch(path: string, { method = "GET", body }: ApiInit = {}): Promise<Response> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  const isForm = body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body: isForm ? body : body && JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "network_error", "No se pudo conectar con el servidor. Inténtalo de nuevo.");
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
    const code = payload?.error?.code ?? "unknown_error";
    throw new ApiError(response.status, code, translateError(response.status, code, payload?.error?.message ?? ""));
  }
  return response;
}

export async function api<T>(path: string, init?: ApiInit): Promise<T> {
  const response = await apiFetch(path, init);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const PER_PAGE = 100; // máximo del backend
const MAX_PAGES = 10;

/**
 * Trae todas las páginas porque las tablas filtran y paginan en el navegador.
 * shortcut: hasta 1000 registros por lista; con más, pasar filtros y paginación al servidor.
 */
export async function apiAll<T>(path: string, query: Record<string, string | undefined> = {}): Promise<{ data: T[] }> {
  const data: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
    const result = await api<{ data: T[]; meta: { total_pages: number } }>(`${path}?${params}`);
    data.push(...result.data);
    if (page >= result.meta.total_pages) break;
  }
  return { data };
}
