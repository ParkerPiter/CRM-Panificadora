import type { ApiSaleDetail } from "@/types/api";

type SaleState = Pick<ApiSaleDetail, "status" | "editRequests">;

/** La solicitud sin respuesta, si la hay. */
export const pendingEditRequest = (sale: SaleState) =>
  sale.editRequests.find((request) => request.status === "PENDIENTE");

/**
 * El backend marca la venta como "en edición" apenas se pide, antes de que alguien decida.
 * Solo se puede reenviar cuando la solicitud más reciente fue aprobada.
 */
export const canResubmit = (sale: SaleState) =>
  sale.status === "EDICION_HABILITADA" && sale.editRequests[0]?.status === "APROBADA";
