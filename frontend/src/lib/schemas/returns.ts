import { z } from "zod";

export const returnPayloadSchema = z.object({
  saleId: z.string().min(1),
  clientId: z.string().min(1),
  reason: z.string().trim().min(3, "Escribe al menos 3 caracteres.").max(100, "Máximo 100 caracteres.").optional(),
  notes: z.string().trim().max(1000, "Máximo 1000 caracteres.").optional(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().positive() })).min(1),
});

export type ReturnPayload = z.infer<typeof returnPayloadSchema>;
