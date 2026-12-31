import {
  Bell,
  BellRing,
  CalendarClock,
  LayoutDashboard,
  LifeBuoy,
  type LucideIcon,
  Package,
  ReceiptText,
  ShoppingCart,
  Undo2,
  UserCog,
  UserRound,
  Users,
  Warehouse,
} from "lucide-react";

import { type AppRoute, canAccess } from "@/lib/auth/roles";
import type { UserRole } from "@/types/api";

export type NavBadge = "new" | "updated";

export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

export interface NavMainLinkItem extends NavItemBase {
  url: AppRoute;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    label: "General",
    items: [
      { id: "dashboard", title: "Dashboard", url: "/dashboard/crm", icon: LayoutDashboard },
      { id: "notifications", title: "Notificaciones", url: "/dashboard/notificaciones", icon: Bell },
    ],
  },
  {
    id: 2,
    label: "Administración",
    items: [
      { id: "users", title: "Usuarios", url: "/dashboard/usuarios", icon: UserCog },
      { id: "products", title: "Productos", url: "/dashboard/productos", icon: Package },
      { id: "inventory", title: "Inventario", url: "/dashboard/inventario", icon: Warehouse },
      { id: "credit-levels", title: "Niveles de crédito", url: "/dashboard/niveles-credito", icon: CalendarClock },
    ],
  },
  {
    id: 3,
    label: "Operación",
    items: [
      { id: "sellers", title: "Vendedores", url: "/dashboard/vendedores", icon: Users },
      { id: "clients", title: "Cartera de clientes", url: "/dashboard/cartera", icon: UserRound },
      { id: "sales", title: "Ventas", url: "/dashboard/ventas", icon: ShoppingCart },
      { id: "returns", title: "Devoluciones", url: "/dashboard/devoluciones", icon: Undo2 },
      { id: "billing", title: "Facturación", url: "/dashboard/facturacion", icon: ReceiptText },
      { id: "payment-alerts", title: "Alertas de pago", url: "/dashboard/alertas-pago", icon: BellRing },
    ],
  },
  {
    id: 4,
    label: "Ayuda",
    items: [{ id: "support", title: "Soporte", url: "/dashboard/soporte", icon: LifeBuoy }],
  },
];

/** Deja solo los enlaces que el rol puede abrir y descarta grupos vacíos. */
export function filterNavByRole(groups: readonly NavGroup[], role: UserRole): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.subItems !== undefined || canAccess(role, item.url)),
    }))
    .filter((group) => group.items.length > 0);
}
