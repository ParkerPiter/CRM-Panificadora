"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { PasswordField } from "@/components/form/password-field";
import { showActionError } from "@/components/form/show-action-error";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { type ResetPasswordInput, resetPasswordSchema } from "@/lib/schemas/auth";
import { resetPasswordAction } from "@/server/password-actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = (values: ResetPasswordInput) => {
    startTransition(async () => {
      const result = await resetPasswordAction(token, values);
      if (!result.ok) {
        showActionError(result, form);
        return;
      }
      toast.success("Contraseña actualizada. Ya puedes iniciar sesión.");
      router.push("/auth/v1/login");
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <PasswordField
          control={form.control}
          name="newPassword"
          label="Contraseña nueva"
          description="Mínimo 8 caracteres, con al menos una letra y un número."
          autoComplete="new-password"
        />
        <PasswordField
          control={form.control}
          name="confirmPassword"
          label="Repite la contraseña nueva"
          autoComplete="new-password"
        />
      </FieldGroup>
      <Button className="w-full" type="submit" disabled={isPending}>
        {isPending ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
