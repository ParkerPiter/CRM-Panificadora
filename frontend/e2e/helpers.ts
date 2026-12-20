import fs from "node:fs";
import path from "node:path";

import { type APIRequestContext, type Page, request as playwrightRequest } from "@playwright/test";

export const PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? "Panificadora123!";
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3001";
export const AUTH_DIR = path.join(__dirname, ".auth");

export const ROLES = {
  superadmin: "superadmin",
  contabilidad: "contabilidad",
  vendedor: "alberto.santaella",
} as const;
export type Role = keyof typeof ROLES;

export const authFile = (role: Role) => path.join(AUTH_DIR, `${role}.json`);
export const ensureAuthDir = () => fs.mkdirSync(AUTH_DIR, { recursive: true });

export async function login(page: Page, username: string) {
  await page.goto("/auth/v1/login");
  // Hasta que React hidrata el formulario, el envío no hace nada.
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Usuario o correo").fill(username);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/dashboard/);
}

interface ApiSale {
  id: string;
  saleCode: string;
  status: string;
  taxUsd: string;
  paymentProofUrl: string | null;
  invoice: { id: string } | null;
}

let salesPromise: Promise<ApiSale[]> | undefined;

// Una sola consulta por proceso: el backend limita los inicios de sesión a 30 por minuto.
function listSales(): Promise<ApiSale[]> {
  salesPromise ??= (async () => {
    const api: APIRequestContext = await playwrightRequest.newContext({ baseURL: API_URL });
    try {
      const auth = await api.post("/api/auth/login", { data: { identifier: ROLES.vendedor, password: PASSWORD } });
      const token = (await auth.json()).data.accessToken as string;
      const response = await api.get("/api/sales?per_page=100", { headers: { Authorization: `Bearer ${token}` } });
      return (await response.json()).data as ApiSale[];
    } finally {
      await api.dispose();
    }
  })();
  return salesPromise;
}

/** Busca una venta de los datos de prueba (los códigos cambian en cada base, los ids también). */
export async function findSale(predicate: (sale: ApiSale) => boolean): Promise<ApiSale> {
  const sale = (await listSales()).find((candidate) => !candidate.saleCode.startsWith("SEED-INIT-") && predicate(candidate));
  if (!sale) throw new Error("No hay una venta de prueba que cumpla la condición. ¿Corriste backend/scripts/demo-data.mjs?");
  return sale;
}

export const hasRealProof = (url: string | null) => Boolean(url) && url !== "pendiente-de-carga";
