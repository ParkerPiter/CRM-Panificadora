import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Escribe tu usuario o correo.").max(150),
  password: z.string().min(1, "Escribe tu contraseña.").max(200),
  remember: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;
