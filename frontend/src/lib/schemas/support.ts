import { z } from "zod";

export const supportSchema = z.object({
  title: z.string().trim().min(3, "Escribe al menos 3 caracteres.").max(200, "Máximo 200 caracteres."),
  message: z.string().trim().min(5, "Escribe al menos 5 caracteres.").max(3000, "Máximo 3000 caracteres."),
});

export type SupportInput = z.infer<typeof supportSchema>;
