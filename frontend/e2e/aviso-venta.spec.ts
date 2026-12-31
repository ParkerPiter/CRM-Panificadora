import { expect, request as playwrightRequest, test } from "@playwright/test";

import { API_URL, PASSWORD, ROLES, authFile } from "./helpers";

// Una venta nueva por aprobar debe avisar a Contabilidad y Superadmin (y no al vendedor).

async function createPendingSale(): Promise<string> {
  const api = await playwrightRequest.newContext({ baseURL: API_URL });
  try {
    const auth = await api.post("/api/auth/login", { data: { identifier: ROLES.vendedor, password: PASSWORD } });
    const login = (await auth.json()).data as { accessToken: string; user: { id: string } };
    const headers = { Authorization: `Bearer ${login.accessToken}` };
    const clients = (await (await api.get(`/api/sellers/${login.user.id}/clients?per_page=50`, { headers })).json()).data as {
      id: string;
      hasCreditLevel: boolean;
    }[];
    const products = (await (await api.get("/api/products?per_page=50", { headers })).json()).data as {
      id: string;
      currentStock: string;
    }[];
    const client = clients[0];
    const product = products.find((item) => Number(item.currentStock) > 5);
    if (!client || !product) throw new Error("Faltan clientes o productos de prueba (backend/scripts/demo-data.mjs).");

    const sale = await api.post("/api/sales", {
      headers,
      data: {
        clientId: client.id,
        saleType: "REGULAR",
        paymentProofUrl: "https://storage.local/proofs/aviso-e2e.png",
        items: [{ productId: product.id, quantity: 1 }],
      },
    });
    if (!sale.ok()) throw new Error(`No se pudo crear la venta de prueba: ${sale.status()}`);
    return (await sale.json()).data.id as string;
  } finally {
    await api.dispose();
  }
}

test("Contabilidad y Superadmin ven el aviso «Venta por aprobar» con enlace a la venta", async ({ browser }) => {
  const saleId = await createPendingSale();

  for (const role of ["contabilidad", "superadmin"] as const) {
    const context = await browser.newContext({ storageState: authFile(role) });
    const page = await context.newPage();
    await page.goto("/dashboard/notificaciones");
    await expect(page.getByText("Venta por aprobar").first()).toBeVisible();
    await expect(page.locator(`a[href="/dashboard/ventas/${saleId}"]`).first()).toBeVisible();
    await context.close();
  }

  const seller = await browser.newContext({ storageState: authFile("vendedor") });
  const sellerPage = await seller.newPage();
  await sellerPage.goto("/dashboard/notificaciones");
  await expect(sellerPage.locator(`a[href="/dashboard/ventas/${saleId}"]`)).toHaveCount(0);
  await seller.close();
});
