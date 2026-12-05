export const orderFilters = ["Todas", "Por aprobar", "Por pagar", "Vencidas", "Devoluciones"] as const;

export type OrderFilter = (typeof orderFilters)[number];
