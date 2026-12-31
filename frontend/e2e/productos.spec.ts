import { expect, test } from "@playwright/test";

import { authFile } from "./helpers";

test.use({ storageState: authFile("superadmin") });

test("el catálogo no maneja IVA", async ({ page }) => {
  await page.goto("/dashboard/productos");
  await expect(page.getByText("Pan Canilla Tradicional").locator("visible=true").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\bIVA\b/);

  await page.getByRole("button", { name: "Nuevo producto" }).locator("visible=true").first().click();
  await expect(page.getByRole("dialog").getByLabel("Precio (USD)")).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel(/IVA/)).toHaveCount(0);
});
