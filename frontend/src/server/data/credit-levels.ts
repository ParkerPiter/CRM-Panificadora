import type { CreditLevelInput } from "@/lib/schemas/credit-levels";
import { api, seg } from "@/server/api-client";
import type { ApiCreditLevel } from "@/types/api";

/** Sin paginar. */
export function listCreditLevels(filters: { includeInactive?: boolean } = {}) {
  return api<{ data: ApiCreditLevel[] }>(`/api/credit-levels${filters.includeInactive ? "?includeInactive=true" : ""}`);
}

export async function createCreditLevel({ isActive: _isActive, ...input }: CreditLevelInput): Promise<void> {
  await api("/api/credit-levels", { method: "POST", body: input });
}

/** El código no se puede cambiar. */
export async function updateCreditLevel(id: string, input: Omit<CreditLevelInput, "code">): Promise<void> {
  const { name, creditDays, description, isActive } = input;
  await api(`/api/credit-levels/${seg(id)}`, { method: "PATCH", body: { name, creditDays, description, isActive } });
}
