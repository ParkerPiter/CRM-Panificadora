/** Error con la forma del backend: { error: { code, message } }. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ActionResult =
  | { ok: true; warning?: string; id?: string; message?: string }
  | { ok: false; code: string; message: string; fieldErrors?: Record<string, string> };

export const INVALID_FORM: ActionResult = {
  ok: false,
  code: "validation_error",
  message: "Revisa los datos del formulario.",
};

/** Convierte un fallo en un resultado que la vista puede mostrar. `fieldByCode` asocia un código a un campo. */
export function toActionError(error: unknown, fieldByCode: Record<string, string> = {}): ActionResult {
  if (!(error instanceof ApiError)) {
    console.error(error);
    return { ok: false, code: "internal_error", message: "Ocurrió un error inesperado. Inténtalo de nuevo." };
  }

  const field = fieldByCode[error.code];
  return {
    ok: false,
    code: error.code,
    message: error.message,
    fieldErrors: field ? { [field]: error.message } : undefined,
  };
}
