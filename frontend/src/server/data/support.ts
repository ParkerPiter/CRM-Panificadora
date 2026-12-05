import type { SupportInput } from "@/lib/schemas/support";
import { api } from "@/server/api-client";

export async function sendTicket(input: SupportInput): Promise<{ emailSent: boolean }> {
  return (await api<{ data: { emailSent: boolean } }>("/api/support", { method: "POST", body: input })).data;
}
