import type React from "react";

export function formatOrderCount(count: number) {
  return `${count} ${count === 1 ? "venta" : "ventas"}`;
}

export function formatSelectedOrderCount(count: number) {
  return `${formatOrderCount(count)} ${count === 1 ? "seleccionada" : "seleccionadas"}`;
}

export function preventPaginationNavigation(event: React.MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
}
