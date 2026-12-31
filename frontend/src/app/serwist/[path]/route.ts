import { createSerwistRoute } from "@serwist/turbopack";

// Genera /serwist/sw.js al compilar. Solo se precarga la pantalla sin conexión: las páginas
// del panel llevan datos de sesión y nunca se guardan (ver `src/app/sw.ts`).
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: [{ url: "/offline", revision: process.env.NEXT_BUILD_ID ?? "1" }],
  globIgnores: ["**/*.map"],
});
