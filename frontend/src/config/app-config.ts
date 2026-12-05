import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "Panificadora Santa Cruz",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  version: packageJson.version,
  copyright: `© ${currentYear}, Panificadora Santa Cruz.`,
  meta: {
    title: "Panificadora Santa Cruz",
    description: "CRM interno de ventas, cartera de clientes y facturación de Panificadora Santa Cruz.",
  },
};
