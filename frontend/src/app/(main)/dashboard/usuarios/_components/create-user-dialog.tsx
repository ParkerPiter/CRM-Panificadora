"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { PasswordInput } from "@/components/form/password-field";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { type CreateUserInput, createUserSchema } from "@/lib/schemas/users";

import { createUserAction } from "../actions";

const TEXT_FIELDS = [
  { name: "fullName", label: "Nombre completo", type: "text", autoComplete: "off" },
  { name: "username", label: "Nombre de usuario", type: "text", autoComplete: "off" },
  { name: "email", label: "Correo", type: "email", autoComplete: "off" },
  { name: "password", label: "Contraseña inicial", type: "password", autoComplete: "new-password" },
] as const;

const DEFAULT_VALUES: CreateUserInput = { fullName: "", username: "", email: "", password: "", role: "VENDEDOR" };

export function CreateUserDialog() {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const form = useForm<CreateUserInput>({ resolver: zodResolver(createUserSchema), defaultValues: DEFAULT_VALUES });

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) form.reset();
  };

  const onSubmit = (values: CreateUserInput) => {
    startTransition(async () => {
      const result = await createUserAction(values);
      if (result.ok) {
        toast.success(`Usuario ${values.username} creado.`);
        onOpenChange(false);
        return;
      }
      const fieldErrors = Object.entries(result.fieldErrors ?? {});
      if (fieldErrors.length === 0) toast.error(result.message);
      for (const [name, message] of fieldErrors) {
        form.setError(name as keyof CreateUserInput, { message }, { shouldFocus: true });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus />
          Nuevo usuario
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo usuario</DialogTitle>
          <DialogDescription>
            El correo y el nombre de usuario no podrán reutilizarse, ni siquiera si la cuenta se da de baja.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            {TEXT_FIELDS.map(({ name, label, type, autoComplete }) => (
              <Controller
                key={name}
                control={form.control}
                name={name}
                render={({ field, fieldState }) => (
                  <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={`user-${name}`}>{label}</FieldLabel>
                    {type === "password" ? (
                      <PasswordInput
                        {...field}
                        id={`user-${name}`}
                        autoComplete={autoComplete}
                        aria-invalid={fieldState.invalid}
                      />
                    ) : (
                      <Input
                        {...field}
                        id={`user-${name}`}
                        type={type}
                        autoComplete={autoComplete}
                        aria-invalid={fieldState.invalid}
                      />
                    )}
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            ))}
            <Controller
              control={form.control}
              name="role"
              render={({ field, fieldState }) => (
                <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="user-role">Rol</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="user-role" className="w-full" aria-invalid={fieldState.invalid}>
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
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creando…" : "Crear usuario"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
