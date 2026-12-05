"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, toActionError } from "@/lib/api-error";
import { type CreateUserInput, createUserSchema } from "@/lib/schemas/users";
import { createUser, deactivateUser } from "@/server/data/users";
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
