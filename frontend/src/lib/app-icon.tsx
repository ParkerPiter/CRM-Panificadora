import { ImageResponse } from "next/og";

import { AppLogo } from "@/components/app-logo";

/**
 * `maskable` deja el logo dentro de la zona segura (80 % central) y rellena todo el lienzo,
 * porque Android recorta el icono en círculo, cuadrado redondeado, etc.
 */
export function createAppIcon(size: number, options: { maskable?: boolean } = {}) {
  const logoSize = size * (options.maskable ? 0.5 : 0.72);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "black",
        color: "white",
      }}
    >
      <AppLogo width={logoSize} height={logoSize} />
    </div>,
    { width: size, height: size },
  );
}
