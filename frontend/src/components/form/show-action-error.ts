import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import type { ActionResult } from "@/lib/api-error";

/** Pone cada error del servidor en su campo; si no hay campo, lo muestra como aviso. */
export function showActionError<TValues extends FieldValues>(
  result: Extract<ActionResult, { ok: false }>,
  form: UseFormReturn<TValues>,
) {
  const fieldErrors = Object.entries(result.fieldErrors ?? {});
  if (fieldErrors.length === 0) toast.error(result.message);
  for (const [name, message] of fieldErrors) {
    form.setError(name as Path<TValues>, { message }, { shouldFocus: true });
  }
}
