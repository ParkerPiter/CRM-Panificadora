"use client";

import * as React from "react";

import { Eye, EyeOff } from "lucide-react";
import { type Control, Controller, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

type PasswordInputProps = Omit<React.ComponentProps<"input">, "type">;

/**
 * Campo de contraseña con ojo para verla u ocultarla.
 * El botón dice «clave» (no «contraseña») para no confundirse con la etiqueta del campo.
 */
export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = React.useState(false);

  return (
    <InputGroup>
      <InputGroupInput {...props} type={visible ? "text" : "password"} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label={visible ? "Ocultar clave" : "Mostrar clave"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

type PasswordFieldProps<TValues extends FieldValues> = Omit<PasswordInputProps, "name"> & {
  control: Control<TValues>;
  name: FieldPathByValue<TValues, string>;
  label: string;
  description?: string;
};

export function PasswordField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  ...inputProps
}: PasswordFieldProps<TValues>) {
  const id = React.useId();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field className="gap-1.5" data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <PasswordInput autoComplete="off" {...inputProps} {...field} id={id} aria-invalid={fieldState.invalid} />
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
