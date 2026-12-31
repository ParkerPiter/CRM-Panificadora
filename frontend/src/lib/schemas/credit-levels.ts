/** Mismas reglas que backend/src/schemas/api.schemas.ts. */
import { z } from "zod";

import { optionalText } from "./fields";

export const creditLevelSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Escribe al menos 2 caracteres.")
    .max(30, "Máximo 30 caracteres.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Usa solo letras, números, guion o guion bajo."),
  name: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(100, "Máximo 100 caracteres."),
  // Vacío significa "sin plazo definido".
  creditDays: z
    .string()
    .trim()
    .regex(/^\d*$/, "Escribe un número entero.")
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(z.number().max(365, "Máximo 365 días.").nullable()),
  description: optionalText(500),
  isActive: z.boolean(),
});

export type CreditLevelFormValues = z.input<typeof creditLevelSchema>;
export type CreditLevelInput = z.output<typeof creditLevelSchema>;
