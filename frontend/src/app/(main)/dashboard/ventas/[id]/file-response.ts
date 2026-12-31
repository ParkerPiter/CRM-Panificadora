export function fileResponse(
  upstream: Response,
  filename: string,
  disposition: "inline" | "attachment" = "inline",
): Response {
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "Content-Disposition": `${disposition}; filename="${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const notAvailable = () => new Response("El archivo no está disponible.", { status: 404 });
