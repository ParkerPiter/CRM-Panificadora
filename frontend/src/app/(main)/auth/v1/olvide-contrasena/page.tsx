import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";

import { AuthShell } from "../../_components/auth-shell";
import { ForgotPasswordForm } from "../../_components/forgot-password-form";

export const metadata: Metadata = { title: `Recuperar contraseña | ${APP_CONFIG.name}` };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Recuperar contraseña"
      description="Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
