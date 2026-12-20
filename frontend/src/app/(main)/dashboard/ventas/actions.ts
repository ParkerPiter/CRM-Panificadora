"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, ApiError, INVALID_FORM, toActionError } from "@/lib/api-error";
import { PENDING_PROOF, proofError } from "@/lib/proof";
import {
  editDecisionSchema,
  editRequestSchema,
  exchangeRateSchema,
  invoiceTypeSchema,
  type SalePayload,
  salePayloadSchema,
} from "@/lib/schemas/sales";
import { overrideTodayRate } from "@/server/data/exchange-rate";
import { listNotifications, markNotificationRead } from "@/server/data/notifications";
import {
  approveSale,
  confirmDelivery,
  createSale,
  decideEdit,
  rejectSale,
  requestEdit,
  updateSale,
  uploadProof,
} from "@/server/data/sales";
import { requireAccess, requireRole } from "@/server/session";

/** El layout completo: listas, detalle, dashboard y contador de notificaciones dependen de las ventas. */
function done(result: ActionResult = { ok: true }): ActionResult {
  revalidatePath("/dashboard", "layout");
  return result;
}

async function run(operation: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await operation();
  } catch (error) {
    // Aunque falle, la pantalla puede estar desactualizada (otra persona cambió la venta).
    revalidatePath("/dashboard", "layout");
    return toActionError(error);
  }
  return done();
}

/** Lee el pedido y el comprobante, que viajan juntos en un FormData. */
function readSaleForm(form: FormData): { payload: SalePayload; file: File | null } | { error: ActionResult } {
  let json: unknown;
  try {
    json = JSON.parse(String(form.get("payload")));
  } catch {
    return { error: INVALID_FORM };
  }
  const parsed = salePayloadSchema.safeParse(json);
  if (!parsed.success) return { error: INVALID_FORM };

  const entry = form.get("proof");
  const file = entry instanceof File && entry.size > 0 ? entry : null;
  const problem = file && proofError(file);
  if (problem) return { error: { ok: false, code: "invalid_proof", message: problem } };
  return { payload: parsed.data, file };
}

/** La venta ya quedó guardada: un fallo al subir el archivo se avisa, no se presenta como error. */
async function attachProof(saleId: string, file: File | null): Promise<ActionResult> {
  if (!file) return done({ ok: true, id: saleId });
  try {
    await uploadProof(saleId, file);
  } catch (error) {
    const result = toActionError(error);
    const reason = result.ok ? "" : result.message;
    return done({
      ok: true,
      id: saleId,
      warning: `La venta se guardó, pero el comprobante no se subió. ${reason} Súbelo desde el detalle.`,
    });
  }
  return done({ ok: true, id: saleId });
}

export async function createSaleAction(form: FormData): Promise<ActionResult> {
  await requireAccess("/dashboard/ventas/nueva");
  const input = readSaleForm(form);
  if ("error" in input) return input.error;

  let saleId: string;
  try {
    const paymentProofUrl = input.file ? PENDING_PROOF : undefined;
    ({ id: saleId } = await createSale({ ...input.payload, paymentProofUrl }));
  } catch (error) {
    return toActionError(error);
  }
  return attachProof(saleId, input.file);
}

export async function updateSaleAction(saleId: string, form: FormData): Promise<ActionResult> {
  await requireAccess("/dashboard/ventas/nueva");
  const input = readSaleForm(form);
  if ("error" in input) return input.error;

  try {
    await updateSale(String(saleId), input.payload);
  } catch (error) {
    return toActionError(error);
  }
  return attachProof(String(saleId), input.file);
}

export async function uploadProofAction(saleId: string, form: FormData): Promise<ActionResult> {
  await requireAccess("/dashboard/ventas/nueva");
  const file = form.get("proof");
  if (!(file instanceof File) || file.size === 0) {
    return {
      ok: false,
      code: "missing_proof",
      message: "Elige el archivo del comprobante.",
    };
  }
  const problem = proofError(file);
  if (problem) return { ok: false, code: "invalid_proof", message: problem };
  return run(() => uploadProof(String(saleId), file));
}

export async function requestEditAction(saleId: string, values: { reason: string }): Promise<ActionResult> {
  await requireRole("VENDEDOR");
  const parsed = editRequestSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;
  return run(() => requestEdit(String(saleId), parsed.data.reason));
}

export async function approveSaleAction(saleId: string, invoiceType: string): Promise<ActionResult> {
  await requireAccess("/dashboard/facturacion");
  const parsed = invoiceTypeSchema.safeParse(invoiceType);
  if (!parsed.success) return INVALID_FORM;
  return run(() => approveSale(String(saleId), parsed.data));
}

export async function rejectSaleAction(saleId: string): Promise<ActionResult> {
  await requireAccess("/dashboard/facturacion");
  return run(() => rejectSale(String(saleId)));
}

/**
 * El backend no retira el aviso de una solicitud respondida: sin esto queda con botones que ya no sirven.
 * Los avisos de otros destinatarios se limpian cuando intentan responder. Un fallo aquí no anula la decisión.
 */
async function clearEditNotice(requestId: string): Promise<void> {
  try {
    const { data } = await listNotifications(true);
    const notices = data.filter((notice) => notice.type === "EDIT_REQUEST" && notice.referenceId === requestId);
    await Promise.all(notices.map((notice) => markNotificationRead(notice.id)));
  } catch {
    // El aviso se puede marcar como leído a mano.
  }
}

export async function decideEditAction(requestId: string, decision: string): Promise<ActionResult> {
  await requireAccess("/dashboard/facturacion");
  const parsed = editDecisionSchema.safeParse(decision);
  if (!parsed.success) return INVALID_FORM;
  return run(async () => {
    try {
      await decideEdit(String(requestId), parsed.data);
    } catch (error) {
      if (error instanceof ApiError && error.code === "edit_request_already_decided") await clearEditNotice(requestId);
      throw error;
    }
    await clearEditNotice(requestId);
  });
}

export async function confirmDeliveryAction(saleId: string): Promise<ActionResult> {
  await requireAccess("/dashboard/ventas/[id]");
  return run(() => confirmDelivery(String(saleId)));
}

export async function overrideRateAction(values: { usdToBs: string }): Promise<ActionResult> {
  await requireRole("SUPERADMIN");
  const parsed = exchangeRateSchema.safeParse(values);
  if (!parsed.success) return INVALID_FORM;
  return run(() => overrideTodayRate(parsed.data.usdToBs));
}
