import { expect, test } from "@playwright/test";

import { authFile } from "./helpers";

test.describe("sin sesión", () => {
  test("el dashboard redirige al inicio de sesión", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/auth\/v1\/login/);
    await expect(page.getByLabel("Usuario o correo")).toBeVisible();
  });
});

test.describe("vendedor", () => {
  test.use({ storageState: authFile("vendedor") });

  test("no entra a la gestión de usuarios", async ({ page }) => {
    await page.goto("/dashboard/usuarios");
    await expect(page).not.toHaveURL(/\/dashboard\/usuarios/);
  });
});

test.describe("superadmin", () => {
  test.use({ storageState: authFile("superadmin") });

  test("ve la gestión de usuarios", async ({ page }) => {
    await page.goto("/dashboard/usuarios");
    await expect(page.getByRole("button", { name: /Crear usuario|Nuevo usuario/ })).toBeVisible();
  });
});
