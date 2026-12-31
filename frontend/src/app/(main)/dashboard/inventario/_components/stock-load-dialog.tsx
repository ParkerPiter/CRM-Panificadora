"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { PackagePlus } from "lucide-react";
import { type Control, Controller, useForm, useWatch } from "react-hook-form";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type StockLoadValues, stockLoadSchema } from "@/lib/schemas/inventory";
import type { ApiRealtimeStock } from "@/types/api";

import { loadStockAction } from "../actions";

function SelectField({
  control,
  name,
  label,
  placeholder,
  options,
}: {
  control: Control<StockLoadValues>;
  name: "productId" | "movementType" | "direction";
  label: string;
  placeholder?: string;
  options: { value: string; label: string }[];
}) {
  const id = React.useId();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field className="gap-1.5" data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={id} ref={field.ref} className="w-full" aria-invalid={fieldState.invalid}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}

/** Con `productId` abre la carga con ese producto ya elegido. */
export function StockLoadDialog({ products, productId }: { products: ApiRealtimeStock[]; productId?: string }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const defaultValues: StockLoadValues = {
    productId: productId ?? "",
    movementType: "REABASTECIMIENTO",
    direction: "sumar",
    quantity: "",
    notes: "",
  };
  const form = useForm<StockLoadValues>({
    resolver: zodResolver(stockLoadSchema, undefined, { raw: true }),
    defaultValues,
  });
  const [selectedId, movementType] = useWatch({ control: form.control, name: ["productId", "movementType"] });
  const selected = products.find((product) => product.id === selectedId);
  const rowProduct = products.find((product) => product.id === productId);

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(defaultValues);
  };

  const onSubmit = (values: StockLoadValues) => {
    startTransition(async () => {
      const result = await loadStockAction(values);
      if (!result.ok) return showActionError(result, form);
      toast.success("Inventario actualizado.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {rowProduct ? (
          <Button variant="outline" size="sm" aria-label={`Cargar stock de ${rowProduct.name}`}>
            Cargar
          </Button>
        ) : (
          <Button>
            <PackagePlus />
            Cargar stock
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cargar o ajustar stock</DialogTitle>
          <DialogDescription>
            {selected ? `Stock actual de ${selected.name}: ${selected.currentStock}.` : "Elige el producto."}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <SelectField
              control={form.control}
              name="productId"
              label="Producto"
              placeholder="Elige un producto"
              options={products.map((product) => ({ value: product.id, label: product.name }))}
            />
            <SelectField
              control={form.control}
              name="movementType"
              label="Tipo de movimiento"
              options={[
                { value: "REABASTECIMIENTO", label: "Reabastecimiento" },
                { value: "CARGA_INICIAL", label: "Carga inicial" },
                { value: "AJUSTE_MANUAL", label: "Ajuste manual" },
              ]}
            />
            {movementType === "AJUSTE_MANUAL" && (
              <SelectField
                control={form.control}
                name="direction"
                label="El ajuste va a"
                options={[
                  { value: "sumar", label: "Sumar al stock" },
                  { value: "restar", label: "Restar del stock" },
                ]}
              />
            )}
            <TextField control={form.control} name="quantity" label="Cantidad" inputMode="decimal" />
            <TextField control={form.control} name="notes" label="Nota (opcional)" />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : "Guardar movimiento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
