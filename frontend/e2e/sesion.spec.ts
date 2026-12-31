import { expect, test } from "@playwright/test";

import { PASSWORD, ROLES } from "./helpers";

// «Mantener la sesión iniciada»: con la casilla las cookies duran 14 días; sin ella mueren al cerrar el navegador.

test.use({ storageState: { cookies: [], origins: [] } });

const SESSION_COOKIES = ["crm_access", "crm_refresh", "crm_remember"];
const FOURTEEN_DAYS = 14 * 24 * 60 * 60;

async function loginWith(page: import("@playwright/test").Page, remember: boolean) {
  await page.goto("/auth/v1/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Usuario o correo").fill(ROLES.vendedor);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  if (remember) await page.getByLabel("Mantener la sesión iniciada").check();
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/dashboard/);
}

test("con la casilla las cookies duran 14 días", async ({ page, context }) => {
  await loginWith(page, true);
  const cookies = (await context.cookies()).filter((cookie) => SESSION_COOKIES.includes(cookie.name));
  expect(cookies.map((cookie) => cookie.name).sort()).toEqual([...SESSION_COOKIES].sort());

  const now = Date.now() / 1000;
  for (const cookie of cookies) {
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.expires, cookie.name).toBeGreaterThan(now + FOURTEEN_DAYS - 600);
    expect(cookie.expires, cookie.name).toBeLessThan(now + FOURTEEN_DAYS + 600);
  }
});

test("sin la casilla las cookies son de sesión", async ({ page, context }) => {
  await loginWith(page, false);
  const cookies = (await context.cookies()).filter((cookie) => SESSION_COOKIES.includes(cookie.name));
  expect(cookies).toHaveLength(3);
  for (const cookie of cookies) expect(cookie.expires, cookie.name).toBe(-1);
});

test("la renovación del token conserva la duración de las cookies", async ({ page, context }) => {
  await loginWith(page, true);
  // Se quita el token de acceso: el proxy debe renovarlo con el de refresco y mantener los 14 días.
  await context.clearCookies({ name: "crm_access" });
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/dashboard/);

  const cookies = (await context.cookies()).filter((cookie) => SESSION_COOKIES.includes(cookie.name));
  expect(cookies).toHaveLength(3);
  const now = Date.now() / 1000;
  for (const cookie of cookies) expect(cookie.expires, cookie.name).toBeGreaterThan(now + FOURTEEN_DAYS - 600);
});
