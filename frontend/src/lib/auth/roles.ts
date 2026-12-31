import type { UserRole } from "@/types/api";

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPERADMIN: "Superadmin",
  CONTABILIDAD: "Facturación / Contabilidad",
  VENDEDOR: "Vendedor",
};

/** Única fuente de verdad de qué rol puede entrar a cada ruta. */
export const ROUTE_ACCESS = {
  "/dashboard/crm": ["SUPERADMIN"],
  "/dashboard/usuarios": ["SUPERADMIN"],
  "/dashboard/productos": ["SUPERADMIN"],
  "/dashboard/inventario": ["SUPERADMIN", "CONTABILIDAD"],
  "/dashboard/niveles-credito": ["SUPERADMIN"],
  "/dashboard/vendedores": ["SUPERADMIN", "CONTABILIDAD"],
  "/dashboard/cartera": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  "/dashboard/facturacion": ["SUPERADMIN", "CONTABILIDAD"],
  "/dashboard/alertas-pago": ["SUPERADMIN", "CONTABILIDAD"],
  "/dashboard/ventas": ["SUPERADMIN", "VENDEDOR"],
  "/dashboard/ventas/nueva": ["SUPERADMIN", "VENDEDOR"],
  // Contabilidad abre el detalle desde Facturación, Vendedores o una notificación.
  "/dashboard/ventas/[id]": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  "/dashboard/devoluciones": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  "/dashboard/notificaciones": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  "/dashboard/cambiar-contrasena": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  "/dashboard/soporte": ["SUPERADMIN", "CONTABILIDAD", "VENDEDOR"],
  // Fuera del menú; se conserva para reutilizar sus componentes.
  "/dashboard/profile": ["SUPERADMIN"],
} as const satisfies Record<string, readonly UserRole[]>;

export type AppRoute = keyof typeof ROUTE_ACCESS;

export const HOME_BY_ROLE: Record<UserRole, AppRoute> = {
  SUPERADMIN: "/dashboard/crm",
  CONTABILIDAD: "/dashboard/vendedores",
  VENDEDOR: "/dashboard/cartera",
};

export function canAccess(role: UserRole, route: AppRoute): boolean {
  const allowed: readonly UserRole[] | undefined = ROUTE_ACCESS[route];
  return allowed?.includes(role) ?? false;
}
