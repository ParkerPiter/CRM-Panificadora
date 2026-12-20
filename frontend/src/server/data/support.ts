import { api } from "@/server/api-client";

/** El backend agrega solo el nombre, rol y correo de quien reporta. */
export async function sendTicket(input: { title: string; message: string }): Promise<{ emailSent: boolean }> {
  return (await api<{ data: { emailSent: boolean } }>("/api/support", { method: "POST", body: input })).data;
}
