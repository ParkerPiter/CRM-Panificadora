/** Resumen de avisos sin leer para la campana. El navegador no habla con el backend: pasa por aquí. */
import { NextResponse } from "next/server";

import { ApiError } from "@/lib/api-error";
import { getUnreadSummary } from "@/server/data/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getUnreadSummary());
  } catch (error) {
    // 401 y 429 los entiende la campana (deja de preguntar o espera más); el resto cuenta como fallo.
    const status = error instanceof ApiError && error.status >= 400 ? error.status : 502;
    return NextResponse.json({ error: true }, { status });
  }
}
