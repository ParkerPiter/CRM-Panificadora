"use client";

import * as React from "react";

import Link from "next/link";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { PasswordField } from "@/components/form/password-field";
import { showActionError } from "@/components/form/show-action-error";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { type LoginInput, loginSchema } from "@/lib/schemas/auth";
import { PAYMENT_NOTICE_KEY } from "@/lib/session-notice";
import { loginAction } from "@/server/session-actions";

export function LoginForm() {
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", remember: false },
  });

  const onSubmit = (values: LoginInput) => {
    startTransition(async () => {
      // Si las credenciales son correctas la acción redirige y no devuelve nada.
      sessionStorage.removeItem(PAYMENT_NOTICE_KEY); // el aviso de pagos vuelve a salir en este inicio de sesión
      const result = await loginAction(values);
      if (result && !result.ok) showActionError(result, form);
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <TextField
          control={form.control}
          name="identifier"
          label="Usuario o correo"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
        <PasswordField control={form.control} name="password" label="Contraseña" autoComplete="current-password" />
        <Controller
          control={form.control}
          name="remember"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox
                id="login-remember"
                name={field.name}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(Boolean(checked))}
              />
              <FieldLabel htmlFor="login-remember" className="font-normal">
                Mantener la sesión iniciada
              </FieldLabel>
            </Field>
          )}
        />
      </FieldGroup>
      <Button className="w-full" type="submit" disabled={isPending}>
        {isPending ? "Entrando…" : "Entrar"}
      </Button>
      <Link
        href="/auth/v1/olvide-contrasena"
        className="text-muted-foreground hover:text-foreground text-center text-sm underline underline-offset-4"
      >
        ¿Olvidaste tu contraseña?
      </Link>
    </form>
  );
}
