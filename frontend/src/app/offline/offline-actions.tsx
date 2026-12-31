"use client";

import { Button } from "@/components/ui/button";

export function OfflineActions() {
  return <Button onClick={() => window.location.reload()}>Reintentar</Button>;
}
