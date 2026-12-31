import { z } from "zod";

import { decimalField } from "./fields";

export const stockLoadSchema = z
  .object({
    productId: z.string().min(1, "Elige un producto."),
    movementType: z.enum(["REABASTECIMIENTO", "CARGA_INICIAL", "AJUSTE_MANUAL"]),
    // Solo cuenta en los ajustes; el teclado numérico del teléfono no siempre tiene el signo menos.
    direction: z.enum(["sumar", "restar"]),
    quantity: decimalField().refine((value) => value > 0, "Debe ser mayor que cero."),
    notes: z.string().trim().max(500, "Máximo 500 caracteres."),
  })
  .transform(({ direction, quantity, movementType, ...rest }) => ({
    ...rest,
    movementType,
    quantityDelta: movementType === "AJUSTE_MANUAL" && direction === "restar" ? -quantity : quantity,
  }));

export type StockLoadValues = z.input<typeof stockLoadSchema>;
