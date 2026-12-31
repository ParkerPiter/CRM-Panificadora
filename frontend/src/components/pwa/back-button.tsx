"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";

import { isStandalone } from "./use-pwa-install";

/** En la app instalada no hay botón "atrás" del navegador, así que se ofrece uno en la cabecera. */
export function BackButton() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => setVisible(isStandalone()), []);
  if (!visible) return null;

  return (
    <Button variant="ghost" size="icon" aria-label="Volver" onClick={() => router.back()}>
      <ArrowLeft />
    </Button>
  );
}
