import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app-config";

import { AuthShell } from "../../_components/auth-shell";
import { ResetPasswordForm } from "../../_components/reset-password-form";

export const metadata: Metadata = {
  title: `Restablecer contraseña | ${APP_CONFIG.name}`,
  // El enlace lleva un token: que no se mande a otros sitios como referencia.
  referrer: "no-referrer",
  robots: { index: false },
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthShell title="Enlace incompleto" description="Abre el enlace completo que te enviamos por correo o pide uno nuevo.">
        <Button asChild className="w-full">
          <Link href="/auth/v1/olvide-contrasena">Pedir un enlace nuevo</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Elige tu contraseña nueva" description="Después podrás iniciar sesión con ella.">
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
