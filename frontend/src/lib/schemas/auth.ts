import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Escribe tu usuario o correo.").max(150),
  password: z.string().min(1, "Escribe tu contraseña.").max(200),
  remember: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Misma regla que NewPasswordSchema del backend: 8+ caracteres con letra y número. */
const newPassword = z
  .string()
  .min(8, "Escribe al menos 8 caracteres.")
  .max(200, "Máximo 200 caracteres.")
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), "Incluye al menos una letra y un número.");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Escribe tu contraseña actual.").max(200),
    newPassword,
    confirmPassword: z.string().min(1, "Repite la contraseña nueva."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Ingresa un correo válido.").max(150)),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    newPassword,
    confirmPassword: z.string().min(1, "Repite la contraseña nueva."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
