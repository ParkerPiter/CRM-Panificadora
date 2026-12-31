"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { HOME_BY_ROLE } from "@/lib/auth/roles";
import { type LoginInput, loginSchema } from "@/lib/schemas/auth";
import type { SessionUser } from "@/types/api";

import { api } from "./api-client";
import { ACCESS_COOKIE, type AuthTokens, REFRESH_COOKIE, REMEMBER_COOKIE, sessionCookies } from "./auth-tokens";

/** Si todo va bien redirige; solo devuelve algo cuando falla. */
export async function loginAction(values: LoginInput): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;
  const { identifier, password, remember } = parsed.data;

  let user: SessionUser;
  try {
    const { data } = await api<{ data: AuthTokens & { user: SessionUser } }>("/api/auth/login", {
      method: "POST",
      body: { identifier, password },
    });
    const store = await cookies();
    for (const cookie of sessionCookies(data, remember)) store.set(cookie);
    user = data.user;
  } catch (error) {
    return toActionError(error);
  }
  redirect(HOME_BY_ROLE[user.role]);
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  try {
    await api("/api/auth/logout", { method: "POST", body: { refreshToken } });
  } catch {
    // Aunque el backend no responda, este navegador cierra la sesión.
  }
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, REMEMBER_COOKIE]) store.delete(name);
  redirect("/auth/v1/login");
}
