/** Mismas reglas que backend/src/schemas/api.schemas.ts. */
import { z } from "zod";

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(150, "Máximo 150 caracteres."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Escribe al menos 3 caracteres.")
    .max(50, "Máximo 50 caracteres.")
    .regex(/^[a-z0-9._-]+$/, "Usa solo letras, números, punto, guion o guion bajo."),
  email: z.string().trim().toLowerCase().pipe(z.email("Ingresa un correo válido.").max(150, "Máximo 150 caracteres.")),
  password: z.string().min(8, "Escribe al menos 8 caracteres.").max(200, "Máximo 200 caracteres."),
  role: z.enum(["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"], "Elige un rol."),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

/** Editar usuario: el nombre de usuario no cambia. */
export const updateUserSchema = createUserSchema.pick({ fullName: true, email: true, role: true });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
