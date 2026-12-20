import { expect, test } from "@playwright/test";

import { authFile, findSale, hasRealProof } from "./helpers";

test.describe("captura de pago", () => {
  test.describe("vendedor", () => {
    test.use({ storageState: authFile("vendedor") });

    test("ve su captura ya cargada, sin IVA, y puede cambiarla", async ({ page }) => {
      // Ventas anteriores al cambio conservan su IVA: se prueba con una creada sin él.
      const sale = await findSale(
        (s) => s.status === "PENDIENTE_APROBACION" && hasRealProof(s.paymentProofUrl) && Number(s.taxUsd) === 0,
      );
      await page.goto(`/dashboard/ventas/${sale.id}`);
      await expect(page.getByText("Captura de pago ya cargada")).toBeVisible();
      await expect(page.getByRole("button", { name: "Cambiar captura" })).toBeVisible();
      await expect(page.getByText("IVA", { exact: true })).toHaveCount(0);
    });
  });

  for (const role of ["contabilidad", "superadmin"] as const) {
    test.describe(role, () => {
      test.use({ storageState: authFile(role) });

      test("ve la captura del vendedor y la amplía en un modal", async ({ page }) => {
        const sale = await findSale((s) => s.status === "PENDIENTE_APROBACION" && hasRealProof(s.paymentProofUrl));
        await page.goto(`/dashboard/ventas/${sale.id}`);
        const thumbnail = page.getByRole("img", { name: "Captura de pago", exact: true });
        await expect(thumbnail).toBeVisible();
        await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

        await page.getByRole("button", { name: "Ampliar la captura de pago" }).click();
        await expect(page.getByRole("dialog").getByRole("img", { name: "Captura de pago ampliada" })).toBeVisible();
      });
    });
  }
});

test.describe("Nota de despacho", () => {
  test.use({ storageState: authFile("contabilidad") });

  test("tiene vista previa del PDF y descarga", async ({ page }) => {
    const sale = await findSale((s) => s.status.startsWith("APROBADA") && Boolean(s.invoice));
    await page.goto(`/dashboard/ventas/${sale.id}`);
    await page.getByRole("button", { name: /Vista previa de la Nota de Despacho/ }).first().click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("canvas").first()).toBeVisible({ timeout: 30_000 });

    const download = page.waitForEvent("download");
    await dialog.getByRole("link", { name: "Descargar Nota de Despacho" }).click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  });
});
