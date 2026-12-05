import { api } from "@/server/api-client";
import type { ApiDashboardSummary } from "@/types/api";

export async function getDashboardSummary(): Promise<ApiDashboardSummary> {
  return (await api<{ data: ApiDashboardSummary }>("/api/dashboard/summary")).data;
}
