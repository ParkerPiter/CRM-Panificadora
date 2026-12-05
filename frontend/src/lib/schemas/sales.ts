/** Mismas reglas que backend/src/schemas/api.schemas.ts. */
import { z } from "zod";

import { decimalField } from "./fields";

export const salePayloadSchema = z.object({
  clientId: z.string().min(1),
  saleType: z.enum(["REGULAR", "ADICIONAL"]),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().positive().max(99_999) })).min(1),
});

export type SalePayload = z.infer<typeof salePayloadSchema>;

export const editRequestSchema = z.object({
  reason: z.string().trim().min(5, "Explica el motivo (al menos 5 caracteres).").max(1000, "Máximo 1000 caracteres."),
});

export const invoiceTypeSchema = z.enum(["NOTA_COMUN", "NOTA_FISCAL"]);
export const editDecisionSchema = z.enum(["APROBADA", "DENEGADA"]);

export const exchangeRateSchema = z.object({
  usdToBs: decimalField(1_000_000).refine((value) => value > 0, "Debe ser mayor que cero."),
});
