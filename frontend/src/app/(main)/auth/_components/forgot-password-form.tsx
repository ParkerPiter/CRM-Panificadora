"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";

import { showActionError } from "@/components/form/show-action-error";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { type ForgotPasswordInput, forgotPasswordSchema } from "@/lib/schemas/auth";
import { forgotPasswordAction } from "@/server/password-actions";

export function ForgotPasswordForm() {
  const [isPending, startTransition] = React.useTransition();
  const [sent, setSent] = React.useState(false);
  const form = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  const onSubmit = (values: ForgotPasswordInput) => {
    startTransition(async () => {
      const result = await forgotPasswordAction(values);
      if (result.ok) setSent(true);
      else showActionError(result, form);
    });
  };

  if (sent) {
    return (
      <div className="flex flex-col gap-4 text-center" role="status">
        <p>Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. El enlace vence en 60 minutos.</p>
        <p className="text-muted-foreground text-sm">
          ¿No llega? Revisa la carpeta de correo no deseado o pide a un Superadmin que restablezca tu contraseña.
        </p>
        <Button asChild variant="outline">
          <Link href="/auth/v1/login">Volver a iniciar sesión</Link>
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <TextField control={form.control} name="email" label="Correo" type="email" autoComplete="email" spellCheck={false} />
      </FieldGroup>
      <Button className="w-full" type="submit" disabled={isPending}>
        {isPending ? "Enviando…" : "Enviar enlace"}
      </Button>
      <Link
        href="/auth/v1/login"
        className="text-muted-foreground hover:text-foreground text-center text-sm underline underline-offset-4"
      >
        Volver a iniciar sesión
      </Link>
    </form>
  );
}
