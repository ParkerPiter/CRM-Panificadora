/** El backend responde en inglés; aquí se traduce por `code`. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "Usuario o contraseña incorrectos.",
  account_inactive: "Esta cuenta está dada de baja.",
  missing_token: "Tu sesión expiró. Vuelve a entrar.",
  invalid_token: "Tu sesión expiró. Vuelve a entrar.",
  forbidden: "No tienes permiso para hacer esto.",
  email_taken: "Ese correo ya está registrado.",
  username_taken: "Ese nombre de usuario ya está registrado.",
  cannot_self_delete: "No puedes darte de baja a ti mismo.",
  user_not_found: "El usuario no existe o ya fue dado de baja.",
  credit_level_code_taken: "Ya existe un nivel con ese código.",
  credit_level_not_found: "El nivel de crédito no existe.",
  invalid_credit_level: "Ese nivel de crédito no existe o está inactivo.",
  client_not_found: "El cliente no existe o está inactivo.",
  seller_not_found: "El vendedor no existe o está inactivo.",
  product_not_found: "El producto no existe.",
  sku_deleted: "Ese SKU pertenece a un producto eliminado.",
  invalid_products: "Algún producto ya no existe o está inactivo.",
  payment_proof_required: "Las ventas de contado necesitan el comprobante de pago.",
  missing_proof: "Adjunta el comprobante de pago.",
  invalid_file_type: "El comprobante debe ser JPG, PNG o PDF.",
  file_too_large: "El comprobante no puede pesar más de 5 MB.",
  sale_not_found: "La venta no existe.",
  sale_not_editable: "Esta venta no está habilitada para edición.",
  invalid_sale_state: "La venta cambió de estado. Actualiza la página.",
  edit_request_not_found: "La solicitud de edición no existe.",
  edit_request_already_pending: "Esta venta ya tiene una solicitud pendiente.",
  edit_request_already_decided: "Esa solicitud ya fue respondida.",
  sale_has_pending_edit_request: "La venta tiene una solicitud de edición sin responder. Respóndela antes de facturar.",
  sale_client_mismatch: "La venta no pertenece a ese cliente.",
  sale_not_approved: "Solo se pueden devolver ventas aprobadas.",
  return_window_expired: "La devolución no aplica: pasó el plazo desde la entrega.",
  product_not_in_sale: "Ese producto no estaba en la venta.",
  return_quantity_exceeded: "La cantidad supera lo que queda por devolver.",
  return_already_reviewed: "La devolución ya fue revisada.",
  return_not_found: "La devolución no existe.",
  invoice_not_found: "La factura no existe.",
  file_not_found: "El archivo no se encontró.",
  notification_not_found: "La notificación no existe.",
  rate_limit_exceeded: "Demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.",
  validation_error: "El servidor rechazó algún dato. Revisa el formulario.",
};

export function translateError(status: number, code: string, message: string): string {
  if (code === "insufficient_stock") {
    const match = /for (.+): available ([\d.]+)/.exec(message);
    return match ? `Stock insuficiente: solo hay ${match[2]} de ${match[1]}.` : "Stock insuficiente.";
  }
  return MESSAGES[code] ?? `El servidor no pudo completar la operación (error ${status}).`;
}
