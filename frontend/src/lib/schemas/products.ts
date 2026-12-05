/** Mismas reglas que backend/src/schemas/api.schemas.ts. */
import { z } from "zod";

import { decimalField, optionalText } from "./fields";

export const createProductSchema = z.object({
  sku: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(50, "Máximo 50 caracteres."),
  name: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(150, "Máximo 150 caracteres."),
  description: optionalText(1000),
  unitPriceUsd: decimalField(999_999),
  taxRate: decimalField(100),
  currentStock: decimalField(),
  minStockAlert: decimalField(),
  isActive: z.boolean(),
});

export const updateProductSchema = createProductSchema.omit({ sku: true, currentStock: true });

export type ProductFormValues = z.input<typeof createProductSchema>;
export type CreateProductInput = z.output<typeof createProductSchema>;
export type UpdateProductInput = z.output<typeof updateProductSchema>;
