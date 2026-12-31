/** Reglas del comprobante de pago (las mismas del backend). */
export const PROOF_ACCEPT = ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf";
const PROOF_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

/**
 * El backend exige una URL de comprobante al crear la venta de contado, pero solo admite subir el archivo
 * después. Se crea con esta marca y se reemplaza al subirlo.
 */
export const PENDING_PROOF = "pendiente-de-carga";

export const hasProof = (url: string | null) => Boolean(url) && url !== PENDING_PROOF;

export function proofError(file: File): string | null {
  if (!PROOF_TYPES.has(file.type)) return "El comprobante debe ser JPG, PNG o PDF.";
  if (file.size > MAX_PROOF_BYTES) return "El comprobante no puede pesar más de 5 MB.";
  return null;
}
