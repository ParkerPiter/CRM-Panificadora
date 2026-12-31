import { z } from "zod";

/** Tipos de reporte. El texto elegido viaja como título del ticket (el backend pide 3 a 200 caracteres). */
export const SUPPORT_KINDS = {
  CORRECCION: "Corrección",
  ERROR: "Error",
  URGENTE: "Urgente",
} as const;

export type SupportKind = keyof typeof SUPPORT_KINDS;

export const supportSchema = z.object({
  kind: z.string().pipe(z.enum(Object.keys(SUPPORT_KINDS) as [SupportKind, ...SupportKind[]], { error: "Elige un asunto." })),
  message: z.string().trim().min(5, "Escribe al menos 5 caracteres.").max(3000, "Máximo 3000 caracteres."),
});

export type SupportFormValues = z.input<typeof supportSchema>;
export type SupportInput = z.output<typeof supportSchema>;
