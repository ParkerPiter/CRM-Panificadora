import { expect, test } from "@playwright/test";

import { authFile } from "./helpers";

test.use({ storageState: authFile("contabilidad") });

test("Contabilidad abre las alertas de pago y su configuración", async ({ page }) => {
  await page.goto("/dashboard/alertas-pago");
  await expect(page.getByText("Alertas de pago").first()).toBeVisible();

  await page.getByRole("button", { name: "Configurar alerta" }).click();
  await expect(page.getByRole("dialog").getByText("Alerta de pago pendiente")).toBeVisible();
});
