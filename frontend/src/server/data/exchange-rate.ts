import { api } from "@/server/api-client";
import type { ApiExchangeRate } from "@/types/api";

export async function getTodayRate(): Promise<ApiExchangeRate> {
  return (await api<{ data: ApiExchangeRate }>("/api/exchange-rate/today")).data;
}

/** Solo Superadmin: contingencia cuando la fuente externa falla. */
export async function overrideTodayRate(usdToBs: number): Promise<void> {
  await api("/api/exchange-rate/override", { method: "POST", body: { usdToBs } });
}
