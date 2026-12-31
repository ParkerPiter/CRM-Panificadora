/** Renueva el access token antes de que la página o la acción lo usen. */
import { type NextRequest, NextResponse } from "next/server";

import {
  ACCESS_COOKIE,
  API_URL,
  type AuthTokens,
  isExpired,
  REFRESH_COOKIE,
  REMEMBER_COOKIE,
  sessionCookies,
} from "@/server/auth-tokens";

type RefreshResult = AuthTokens | "rejected" | "unavailable";

// El backend rota el refresh token: las peticiones simultáneas deben compartir una sola renovación.
// shortcut: en memoria de una instancia; con varias instancias hace falta un almacén compartido.
const inFlight = new Map<string, Promise<RefreshResult>>();

const RETRY_DELAY_MS = 400;

/** Un fallo pasajero (429, 5xx, red) se reintenta una vez: no debe mandar a la persona al inicio de sesión. */
async function requestRefresh(refreshToken: string, retry = true): Promise<RefreshResult> {
  const result = await requestRefreshOnce(refreshToken);
  if (result !== "unavailable" || !retry) return result;
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return requestRefreshOnce(refreshToken);
}

async function requestRefreshOnce(refreshToken: string): Promise<RefreshResult> {
  try {
    const response = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (response.status === 401 || response.status === 422) return "rejected";
    if (!response.ok) return "unavailable";
    return ((await response.json()) as { data: AuthTokens }).data;
  } catch {
    return "unavailable";
  }
}

function refreshOnce(refreshToken: string): Promise<RefreshResult> {
  let pending = inFlight.get(refreshToken);
  if (!pending) {
    pending = requestRefresh(refreshToken);
    inFlight.set(refreshToken, pending);
    // El resultado se conserva un momento para las peticiones que aún traen la cookie anterior.
    void pending.then((result) => {
      setTimeout(() => inFlight.delete(refreshToken), result === "unavailable" ? 0 : 30_000);
    });
  }
  return pending;
}

export async function proxy(request: NextRequest) {
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken || (accessToken && !isExpired(accessToken))) return NextResponse.next();

  const result = await refreshOnce(refreshToken);
  if (result === "unavailable") return NextResponse.next();

  if (result === "rejected") {
    // La página o la acción ve que no hay sesión y manda al inicio de sesión.
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.delete(ACCESS_COOKIE);
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }

  const cookies = sessionCookies(result, request.cookies.get(REMEMBER_COOKIE)?.value === "1");
  for (const { name, value } of cookies) request.cookies.set(name, value);
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const cookie of cookies) response.cookies.set(cookie);
  return response;
}

export const config = {
  matcher: "/dashboard/:path*",
};
