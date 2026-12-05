/** Cookies de sesión y dirección de la API. Lo usan el proxy y las acciones de servidor. */
export const API_URL = (process.env.API_URL ?? "http://localhost:3001").replace(/\/+$/, "");

export const ACCESS_COOKIE = "crm_access";
export const REFRESH_COOKIE = "crm_refresh";
export const REMEMBER_COOKIE = "crm_remember";

// Igual que JWT_REFRESH_TTL_DAYS del backend (14 por defecto).
const REMEMBER_SECONDS = 14 * 24 * 60 * 60;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/** Sin "mantener la sesión" las cookies mueren al cerrar el navegador. */
export function sessionCookies(tokens: AuthTokens, remember: boolean) {
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { maxAge: REMEMBER_SECONDS } : {}),
  };
  return [
    { name: ACCESS_COOKIE, value: tokens.accessToken, ...options },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, ...options },
    { name: REMEMBER_COOKIE, value: remember ? "1" : "0", ...options },
  ];
}

/** Solo mira `exp`; la firma la valida el backend en cada llamada. */
export function isExpired(jwt: string, marginSeconds = 30): boolean {
  try {
    const payload = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp: number };
    return exp * 1000 <= Date.now() + marginSeconds * 1000;
  } catch {
    return true;
  }
}
