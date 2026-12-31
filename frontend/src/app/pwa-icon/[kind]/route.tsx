import { createAppIcon } from "@/lib/app-icon";

export const dynamic = "force-static";
export const dynamicParams = false;

const ICONS = {
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  maskable: { size: 512, maskable: true },
} as const;

export function generateStaticParams() {
  return Object.keys(ICONS).map((kind) => ({ kind }));
}

/** Iconos del manifest (el mismo logo de `icon.tsx`, con una versión maskable). */
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const icon = ICONS[kind as keyof typeof ICONS];
  if (!icon) return new Response("Not found", { status: 404 });
  return createAppIcon(icon.size, { maskable: icon.maskable });
}
