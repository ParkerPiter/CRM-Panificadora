import type { Metadata } from "next";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";

import { LoginForm } from "../../_components/login-form";

export const metadata: Metadata = {
  title: `Iniciar sesión | ${APP_CONFIG.name}`,
};

export default function LoginV1() {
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

      <div className="bg-background flex w-full items-center justify-center p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-10 py-24 lg:py-32">
          <div className="space-y-4 text-center">
            <div className="font-medium tracking-tight">Iniciar sesión</div>
            <div className="text-muted-foreground mx-auto max-w-xl">
              Ingresa tu usuario o correo y tu contraseña para continuar en {APP_CONFIG.name}.
            </div>
          </div>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
