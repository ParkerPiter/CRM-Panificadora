/** Campos que se escriben como texto en el formulario y viajan como número. */
import { z } from "zod";

/** Acepta coma o punto decimal. */
export const decimalField = (max = 99_999_999) =>
  z
    .string()
    .trim()
    .min(1, "Este campo es obligatorio.")
    .transform((value) => Number(value.replace(",", ".")))
    .pipe(z.number("Escribe un número.").min(0, "No puede ser negativo.").max(max, `Máximo ${max}.`));

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .transform((value) => value || null);
