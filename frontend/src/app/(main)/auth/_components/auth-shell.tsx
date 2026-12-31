import type { ReactNode } from "react";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";

/** Marco de las pantallas públicas de acceso (mismo diseño que el inicio de sesión). */
export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex h-dvh">
      <div className="bg-primary hidden lg:block lg:w-1/3">
        <div className="flex h-full flex-col items-center justify-center p-12 text-center">
          <div className="space-y-6">
            <AppLogo className="text-primary-foreground mx-auto size-12" />
            <h1 className="text-primary-foreground text-4xl font-light">{APP_CONFIG.name}</h1>
          </div>
        </div>
      </div>

      <div className="bg-background flex w-full items-center justify-center overflow-y-auto p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-10 py-12">
          <div className="space-y-4 text-center">
            <h2 className="font-medium tracking-tight">{title}</h2>
            <p className="text-muted-foreground mx-auto max-w-xl">{description}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
