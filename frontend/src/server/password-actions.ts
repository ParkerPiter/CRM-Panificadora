"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
} from "@/lib/schemas/auth";

import { api } from "./api-client";
import { REFRESH_COOKIE } from "./auth-tokens";
import { requireAccess } from "./session";

const CHANGE_FIELD_BY_CODE = { current_password_invalid: "currentPassword", same_password: "newPassword" };

/** Cambia la contraseña de quien tiene la sesión. Esta sesión se conserva; las demás se cierran. */
export async function changePasswordAction(values: ChangePasswordInput): Promise<ActionResult> {
  await requireAccess("/dashboard/cambiar-contrasena");
  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  try {
    await api("/api/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        ...(refreshToken ? { refreshToken } : {}),
      },
    });
  } catch (error) {
    return toActionError(error, CHANGE_FIELD_BY_CODE);
  }
  // Quita el cambio obligatorio del layout si lo había.
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

/** Pública. El mensaje es el mismo exista o no el correo. */
export async function forgotPasswordAction(values: ForgotPasswordInput): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    await api("/api/auth/forgot-password", { method: "POST", body: { email: parsed.data.email } });
  } catch (error) {
    return toActionError(error);
  }
  return { ok: true };
}

/** Pública: la autoriza el enlace del correo. */
export async function resetPasswordAction(token: string, values: ResetPasswordInput): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    await api("/api/auth/reset-password", {
      method: "POST",
      body: { token: String(token), newPassword: parsed.data.newPassword },
    });
  } catch (error) {
    return toActionError(error);
  }
  return { ok: true };
}
