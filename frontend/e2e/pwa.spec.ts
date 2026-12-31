import { expect, test } from "@playwright/test";

import { API_URL, authFile, PASSWORD, ROLES } from "./helpers";

// El service worker solo se registra con el build de producción (`next start`), como en el CI.

test("el manifest permite instalar la app", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/auth/v1/login");
  const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}:${i.purpose}`);
  expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
  for (const icon of manifest.icons) {
    const img = await request.get(icon.src);
    expect(img.ok(), icon.src).toBe(true);
    expect(img.headers()["content-type"]).toContain("image/png");
  }
});

test("el service worker no se guarda en la caché del navegador", async ({ request }) => {
  const res = await request.get("/serwist/sw.js");
  expect(res.ok()).toBe(true);
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test.describe("con sesión", () => {
  test.use({ storageState: authFile("vendedor") });

  test("registra el service worker y no guarda páginas con sesión", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Recarga para que el service worker ya controle la página y vea las peticiones.
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.goto("/dashboard/ventas");
    await page.waitForLoadState("networkidle");

    const cached = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) {
        for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
      }
      return urls;
    });
    expect(cached.length).toBeGreaterThan(0);
    expect(cached.filter((u) => /dashboard|auth|comprobante|factura|\/api\//.test(u))).toEqual([]);
  });

  test("sin conexión muestra la pantalla de aviso", async ({ page, context }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForLoadState("networkidle");

    await context.setOffline(true);
    await page.goto("/dashboard/ventas").catch(() => undefined);
    await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
    await context.setOffline(false);
  });

  test("el menú de cuenta ofrece activar avisos cuando el servidor tiene push", async ({ page, request }) => {
    // Con el backend sin claves VAPID (como en el CI) el interruptor no se muestra: no hay nada que probar.
    const login = await request.post(`${API_URL}/api/auth/login`, {
      data: { identifier: ROLES.vendedor, password: PASSWORD },
    });
    const token = (await login.json()).data.accessToken as string;
    const config = await request.get(`${API_URL}/api/push/public-key`, { headers: { Authorization: `Bearer ${token}` } });
    test.skip(!(await config.json()).data.enabled, "El backend no tiene claves VAPID.");

    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    const before = await page.evaluate(() => Notification.permission);
    await page.getByRole("button", { name: "Abrir menú de cuenta" }).click();
    const item = page.getByRole("menuitem", { name: /avisos/i });
    await expect(item).toBeVisible();
    // Nada se pide ni se activa hasta que la persona toca el interruptor.
    expect(await page.evaluate(() => Notification.permission)).toBe(before);
  });
});
