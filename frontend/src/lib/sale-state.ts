import type { ApiSaleDetail } from "@/types/api";

type SaleState = Pick<ApiSaleDetail, "status" | "editRequests">;

/** La solicitud sin respuesta, si la hay. */
export const pendingEditRequest = (sale: SaleState) =>
  sale.editRequests.find((request) => request.status === "PENDIENTE");

/**
 * La venta pasa a "en edición" cuando se aprueba la solicitud; mientras está pendiente sigue por aprobar,
 * pero el backend no deja facturarla. Solo se puede reenviar con la solicitud más reciente aprobada.
 */
export const canResubmit = (sale: SaleState) =>
  sale.status === "EDICION_HABILITADA" && sale.editRequests[0]?.status === "APROBADA";
