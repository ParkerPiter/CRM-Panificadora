/** Mismas reglas que backend/src/schemas/api.schemas.ts. */
import { z } from "zod";

const text = (min: number, max: number) =>
  z.string().trim().min(min, `Escribe al menos ${min} caracteres.`).max(max, `Máximo ${max} caracteres.`);

export const NO_LEVEL = "sin-nivel";

export const clientSchema = z.object({
  name: text(2, 200),
  taxId: text(4, 50),
  phone: text(6, 50),
  address: text(4, 500),
  creditLevelId: z.string().transform((value) => (value === NO_LEVEL ? null : value)),
  // Vacío para el vendedor: el backend le asigna el cliente a quien lo crea.
  sellerId: z.string().transform((value) => value || undefined),
});

export type ClientFormValues = z.input<typeof clientSchema>;
export type ClientInput = z.output<typeof clientSchema>;
