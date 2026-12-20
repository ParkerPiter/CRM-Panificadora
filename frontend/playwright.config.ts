import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas e2e contra un frontend y un backend ya levantados (con la semilla y `backend/scripts/demo-data.mjs`).
 * Local: backend en Kiri (localhost:3001) y `npm run dev` o `npm start` en localhost:3000.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "es-VE",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "escritorio", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"], testIgnore: /auth\.setup\.ts/ },
    { name: "movil", use: { ...devices["Pixel 7"] }, dependencies: ["setup"], testIgnore: /auth\.setup\.ts/ },
  ],
});
