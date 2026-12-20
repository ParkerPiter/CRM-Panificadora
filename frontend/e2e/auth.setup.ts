import { test as setup } from "@playwright/test";

import { authFile, ensureAuthDir, login, ROLES, type Role } from "./helpers";

setup.describe.configure({ mode: "serial" });

// Un inicio de sesión por rol: el backend limita los accesos a 30 por minuto.
for (const role of Object.keys(ROLES) as Role[]) {
  setup(`sesión de ${role}`, async ({ page }) => {
    ensureAuthDir();
    await login(page, ROLES[role]);
    await page.context().storageState({ path: authFile(role) });
  });
}
