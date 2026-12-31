"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { showActionError } from "@/components/form/show-action-error";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { type UpdateUserInput, updateUserSchema } from "@/lib/schemas/users";
import type { ApiUser } from "@/types/api";

import { updateUserAction } from "../actions";

export function EditUserDialog({ user, isSelf }: { user: ApiUser; isSelf: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const defaults: UpdateUserInput = { fullName: user.fullName, email: user.email, role: user.role };
  const form = useForm<UpdateUserInput>({ resolver: zodResolver(updateUserSchema), defaultValues: defaults });

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(defaults);
  };

  const onSubmit = (values: UpdateUserInput) => {
    startTransition(async () => {
      const result = await updateUserAction(user.id, values);
      if (result.ok) {
        toast.success(`Datos de ${values.fullName} actualizados.`);
        setOpen(false);
      } else {
        showActionError(result, form);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Editar a ${user.fullName}`}>
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar usuario</DialogTitle>
          <DialogDescription>@{user.username} · el nombre de usuario no se puede cambiar.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <TextField control={form.control} name="fullName" label="Nombre completo" />
            <TextField control={form.control} name="email" label="Correo" type="email" />
            <Controller
              control={form.control}
              name="role"
              render={({ field, fieldState }) => (
                <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`edit-role-${user.id}`}>Rol</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isSelf}>
                    <SelectTrigger id={`edit-role-${user.id}`} className="w-full" aria-invalid={fieldState.invalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {Object.entries(ROLE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    {isSelf
                      ? "No puedes cambiar tu propio rol."
                      : "Si cambias el rol, sus sesiones se cierran y entra con los permisos nuevos."}
                  </FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
