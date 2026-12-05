"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen reset={reset} className="min-h-dvh" />;
}
