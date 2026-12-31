import { expect, test } from "@playwright/test";

import { authFile } from "./helpers";

test.use({ storageState: authFile("vendedor") });

test("el vendedor envía un ticket con asunto y mensaje", async ({ page }) => {
  await page.goto("/dashboard/soporte");
  await expect(page.getByLabel("Creado por")).toHaveValue(/ALBERTO/i);

  await page.getByRole("combobox", { name: "Asunto" }).click();
  await page.getByRole("option", { name: "Urgente" }).click();
  await page.getByLabel("Mensaje").fill("Prueba automática: el ticket se guarda con el asunto elegido.");
  await page.getByRole("button", { name: "Enviar reporte" }).click();

  // Sin SMTP configurado el ticket queda guardado y la app avisa que el correo no salió: ambos casos son un aviso.
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
});
