/** Mismas reglas que backend/src/schemas/api.schemas.ts (UpdatePaymentAlertConfigSchema). */
import { z } from "zod";

const hour = (min: number, max: number) =>
  z
    .string()
    .regex(/^\d+$/, "Elige una hora.")
    .transform(Number)
    .pipe(z.number().min(min, "Hora fuera de rango.").max(max, "Hora fuera de rango."));

export const paymentAlertSchema = z.object({
  daysThreshold: z
    .string()
    .trim()
    .regex(/^\d+$/, "Escribe un número entero.")
    .transform(Number)
    .pipe(z.number().min(1, "Mínimo 1 día.").max(365, "Máximo 365 días.")),
  morningHour: hour(0, 11),
  eveningHour: hour(12, 23),
  isActive: z.boolean(),
});

export type PaymentAlertFormValues = z.input<typeof paymentAlertSchema>;
export type PaymentAlertInput = z.output<typeof paymentAlertSchema>;
