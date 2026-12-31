"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, INVALID_FORM, toActionError } from "@/lib/api-error";
import { type CreateUserInput, createUserSchema, type UpdateUserInput, updateUserSchema } from "@/lib/schemas/users";
import { createUser, deactivateUser, reactivateUser, resetUserPassword, updateUser } from "@/server/data/users";
import { requireAccess } from "@/server/session";

const FIELD_BY_CODE = { email_taken: "email", username_taken: "username" };

export async function createUserAction(values: CreateUserInput): Promise<ActionResult> {
  await requireAccess("/dashboard/usuarios");
  const parsed = createUserSchema.safeParse(values);
  if (!parsed.success) return { ok: false, code: "validation_error", message: "Revisa los datos del formulario." };

  try {
    await createUser(parsed.data);
  } catch (error) {
    return toActionError(error, FIELD_BY_CODE);
  }
  // El layout completo: Vendedores y Cartera dependen de los usuarios.
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function deactivateUserAction(userId: string): Promise<ActionResult> {
  await requireAccess("/dashboard/usuarios");

  try {
    await deactivateUser(String(userId));
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function reactivateUserAction(userId: string): Promise<ActionResult> {
  await requireAccess("/dashboard/usuarios");

  try {
    await reactivateUser(String(userId));
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function updateUserAction(userId: string, values: UpdateUserInput): Promise<ActionResult> {
  await requireAccess("/dashboard/usuarios");
  const parsed = updateUserSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;

  try {
    await updateUser(String(userId), parsed.data);
  } catch (error) {
    return toActionError(error, { email_taken: "email" });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export type ResetPasswordResult = Extract<ActionResult, { ok: false }> | { ok: true; temporaryPassword: string };

/** La clave temporal solo viaja en esta respuesta: no se guarda en ningún lado. */
export async function resetUserPasswordAction(userId: string): Promise<ResetPasswordResult> {
  await requireAccess("/dashboard/usuarios");

  try {
    return { ok: true, temporaryPassword: await resetUserPassword(String(userId)) };
  } catch (error) {
    return toActionError(error) as Extract<ActionResult, { ok: false }>;
  }
}
