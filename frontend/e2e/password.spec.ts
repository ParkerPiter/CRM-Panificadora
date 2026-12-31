import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

import { API_URL, authFile, PASSWORD, ROLES } from "./helpers";

// Cada prueba crea sus propios usuarios: nunca se cambian las claves sembradas.

const NEW_PASSWORD = "Nueva1234x";

async function apiLogin(request: APIRequestContext, identifier: string, password: string) {
  return request.post(`${API_URL}/api/auth/login`, { data: { identifier, password } });
}

async function createUser(request: APIRequestContext, label: string, role = "VENDEDOR") {
  const admin = await apiLogin(request, ROLES.superadmin, PASSWORD);
  const token = (await admin.json()).data.accessToken as string;
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const username = `t.${label}.${suffix}`;
  const fullName = `Prueba ${label} ${suffix}`;
  const created = await request.post(`${API_URL}/api/users`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { username, email: `${username}@pruebas.test`, password: PASSWORD, fullName, role },
  });
  expect(created.ok(), await created.text()).toBe(true);
  const id = (await created.json()).data.id as string;
  return { id, username, fullName, email: `${username}@pruebas.test` };
}

async function uiLogin(page: Page, username: string, password: string) {
  await page.goto("/auth/v1/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Usuario o correo").fill(username);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

test.describe("sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("el ojo muestra y oculta la contraseña", async ({ page }) => {
    await page.goto("/auth/v1/login");
    await page.waitForLoadState("networkidle");
    const input = page.getByLabel("Contraseña", { exact: true });
    await input.fill("secreta123");
    await expect(input).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Mostrar clave" }).click();
    await expect(input).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Ocultar clave" }).click();
    await expect(input).toHaveAttribute("type", "password");
  });

  test("cambiar la contraseña pide la actual y cierra la clave anterior", async ({ page, request }) => {
    const user = await createUser(request, "cambio");
    await uiLogin(page, user.username, PASSWORD);
    await page.waitForURL(/\/dashboard/);

    await page.goto("/dashboard/cambiar-contrasena");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Contraseña actual", { exact: true }).fill("incorrecta1");
    await page.getByLabel("Contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel("Repite la contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("La contraseña actual no es correcta.")).toBeVisible();

    await page.getByLabel("Contraseña actual", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText(/Contraseña actualizada/)).toBeVisible();

    expect((await apiLogin(request, user.username, PASSWORD)).status()).toBe(401);
    expect((await apiLogin(request, user.username, NEW_PASSWORD)).ok()).toBe(true);
    // Esta sesión sigue abierta.
    await page.goto("/dashboard/cambiar-contrasena");
    await expect(page.getByText("Cambiar contraseña", { exact: true }).first()).toBeVisible();
  });

  test("la clave nueva necesita letra y número y coincidir", async ({ page, request }) => {
    const user = await createUser(request, "reglas");
    await uiLogin(page, user.username, PASSWORD);
    await page.waitForURL(/\/dashboard/);
    await page.goto("/dashboard/cambiar-contrasena");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Contraseña actual", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Contraseña nueva", { exact: true }).fill("sololetras");
    await page.getByLabel("Repite la contraseña nueva", { exact: true }).fill("otracosa1");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("Incluye al menos una letra y un número.")).toBeVisible();
    await expect(page.getByText("Las contraseñas no coinciden.")).toBeVisible();
  });

  test("olvidé mi contraseña responde igual exista o no el correo", async ({ page, request }) => {
    const user = await createUser(request, "olvido");
    for (const email of [user.email, "nadie.existe@pruebas.test"]) {
      await page.goto("/auth/v1/olvide-contrasena");
      await page.waitForLoadState("networkidle");
      await page.getByLabel("Correo").fill(email);
      await page.getByRole("button", { name: "Enviar enlace" }).click();
      await expect(page.getByText(/Si el correo está registrado/)).toBeVisible();
    }
  });

  test("restablecer con un enlace inválido muestra el error y no cambia nada", async ({ page }) => {
    await page.goto(`/auth/v1/restablecer?token=${"a".repeat(64)}`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel("Repite la contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByText(/El enlace no es válido o ya venció/)).toBeVisible();
  });

  test("sin token pide un enlace nuevo", async ({ page }) => {
    await page.goto("/auth/v1/restablecer");
    await expect(page.getByRole("link", { name: "Pedir un enlace nuevo" })).toBeVisible();
  });
});

test.describe("superadmin", () => {
  test.use({ storageState: authFile("superadmin") });

  // En el celular cada fila es una tarjeta y las acciones están dentro de «Ver detalles».
  async function expandIfMobile(page: Page) {
    const toggle = page.getByRole("button", { name: "Ver detalles" });
    if ((await toggle.count()) === 0) return;
    if ((await toggle.first().getAttribute("aria-expanded")) !== "true") await toggle.first().click();
  }

  async function action(page: Page, name: string | RegExp) {
    await expandIfMobile(page);
    return page.getByRole("button", { name });
  }

  async function findRow(page: Page, fullName: string) {
    await page.goto("/dashboard/usuarios");
    await page.waitForLoadState("networkidle");
    await page.getByPlaceholder("Buscar por nombre, usuario o correo").fill(fullName);
  }

  test("restablece la contraseña: clave temporal una sola vez y cambio obligatorio", async ({
    page,
    browser,
    request,
  }) => {
    const user = await createUser(request, "reset");
    await findRow(page, user.fullName);
    await (await action(page, `Restablecer la contraseña de ${user.fullName}`)).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Restablecer", exact: true }).click();

    const temporary = (await page.getByTestId("temporary-password").textContent())!.trim();
    expect(temporary).toMatch(/^[A-Za-z0-9]{12}$/);
    await page.getByRole("button", { name: "Listo" }).click();
    await expect(page.getByTestId("temporary-password")).toHaveCount(0);

    expect((await apiLogin(request, user.username, PASSWORD)).status()).toBe(401);

    // La persona entra con la clave temporal y solo puede elegir una nueva.
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const personPage = await context.newPage();
    await uiLogin(personPage, user.username, temporary);
    await expect(personPage.getByText("Elige tu contraseña", { exact: true })).toBeVisible();
    await personPage.getByLabel("Contraseña actual", { exact: true }).fill(temporary);
    await personPage.getByLabel("Contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await personPage.getByLabel("Repite la contraseña nueva", { exact: true }).fill(NEW_PASSWORD);
    await personPage.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(personPage.getByText("Elige tu contraseña", { exact: true })).toHaveCount(0);
    await context.close();
    expect((await apiLogin(request, user.username, NEW_PASSWORD)).ok()).toBe(true);
  });

  test("da de baja, reactiva y edita a un usuario", async ({ page, request }) => {
    const user = await createUser(request, "baja");
    await findRow(page, user.fullName);

    await (await action(page, `Dar de baja a ${user.fullName}`)).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Dar de baja", exact: true }).click();
    await expect(await action(page, `Reactivar a ${user.fullName}`)).toBeVisible();
    expect((await apiLogin(request, user.username, PASSWORD)).status()).toBe(401);

    await (await action(page, `Reactivar a ${user.fullName}`)).click();
    await expect(await action(page, `Editar a ${user.fullName}`)).toBeVisible();
    expect((await apiLogin(request, user.username, PASSWORD)).ok()).toBe(true);

    await (await action(page, `Editar a ${user.fullName}`)).click();
    const renamed = `${user.fullName} editado`;
    await page.getByLabel("Nombre completo").fill(renamed);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(await action(page, `Editar a ${renamed}`)).toBeVisible();
  });

  test("en su propia fila no hay restablecer, baja ni cambio de rol", async ({ page }) => {
    await findRow(page, "Administrador General");
    await expandIfMobile(page);
    await expect(page.getByRole("button", { name: /Restablecer la contraseña de Administrador General/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Dar de baja a Administrador General/ })).toHaveCount(0);
    await (await action(page, /Editar a Administrador General/)).click();
    await expect(page.getByText("No puedes cambiar tu propio rol.")).toBeVisible();
  });
});
