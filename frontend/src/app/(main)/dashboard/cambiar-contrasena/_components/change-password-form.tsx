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
import { type ChangePasswordInput, changePasswordSchema } from "@/lib/schemas/auth";
import { changePasswordAction } from "@/server/password-actions";

const DEFAULT_VALUES: ChangePasswordInput = { currentPassword: "", newPassword: "", confirmPassword: "" };

export function ChangePasswordForm() {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const onSubmit = (values: ChangePasswordInput) => {
    startTransition(async () => {
      const result = await changePasswordAction(values);
      if (!result.ok) {
        showActionError(result, form);
        return;
      }
      toast.success("Contraseña actualizada. Las demás sesiones se cerraron.");
      form.reset(DEFAULT_VALUES);
      router.refresh();
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <PasswordField
          control={form.control}
          name="currentPassword"
          label="Contraseña actual"
          autoComplete="current-password"
        />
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
      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}
