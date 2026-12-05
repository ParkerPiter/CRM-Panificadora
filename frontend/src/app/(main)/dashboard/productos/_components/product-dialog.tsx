"use client";

import * as React from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { PackagePlus, Pencil } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { createProductSchema, type ProductFormValues, updateProductSchema } from "@/lib/schemas/products";
import type { ApiProduct } from "@/types/api";

import { createProductAction, updateProductAction } from "../actions";

function getDefaultValues(product?: ApiProduct): ProductFormValues {
  return {
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    description: product?.description ?? "",
    unitPriceUsd: product?.unitPriceUsd ?? "",
    taxRate: product?.taxRate ?? "16",
    currentStock: product?.currentStock ?? "0",
    minStockAlert: product?.minStockAlert ?? "10",
    isActive: product?.isActive ?? true,
  };
}

/** Sin `product` crea uno nuevo; con `product` lo edita. */
export function ProductDialog({ product, existingSkus = [] }: { product?: ApiProduct; existingSkus?: string[] }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  // Al editar no se validan SKU ni stock inicial; el tipo del formulario es el mismo en ambos casos.
  const schema = (product ? updateProductSchema : createProductSchema) as typeof createProductSchema;
  const form = useForm<ProductFormValues>({
    // raw: el formulario conserva el texto; la acción del servidor lo convierte con el mismo esquema.
    resolver: zodResolver(schema, undefined, { raw: true }),
    defaultValues: getDefaultValues(product),
  });
  const sku = useWatch({ control: form.control, name: "sku" });
  const overwrites = !product && existingSkus.includes(sku.trim().toUpperCase());

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) form.reset(getDefaultValues(product));
  };

  const onSubmit = (values: ProductFormValues) => {
    startTransition(async () => {
      const result = product ? await updateProductAction(product.id, values) : await createProductAction(values);
      if (!result.ok) return showActionError(result, form);
      toast.success(product || overwrites ? "Producto actualizado." : "Producto creado.");
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {product ? (
          <Button variant="outline" size="sm" aria-label={`Editar ${product.name}`}>
            <Pencil />
            Editar
          </Button>
        ) : (
          <Button>
            <PackagePlus />
            Nuevo producto
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{product ? `Editar ${product.name}` : "Nuevo producto"}</DialogTitle>
          <DialogDescription>
            {product
              ? `SKU ${product.sku}. El stock (${product.currentStock}) se cambia desde Inventario.`
              : "El SKU no se puede cambiar después."}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            {!product && (
              <TextField
                control={form.control}
                name="sku"
                label="SKU"
                autoCapitalize="characters"
                description={
                  overwrites
                    ? "Este SKU ya existe: al guardar se actualizará ese producto y no se cargará stock."
                    : undefined
                }
              />
            )}
            <TextField control={form.control} name="name" label="Nombre" />
            <TextField control={form.control} name="description" label="Descripción (opcional)" />
            <div className="grid grid-cols-2 items-start gap-3">
              <TextField control={form.control} name="unitPriceUsd" label="Precio (USD)" inputMode="decimal" />
              <TextField control={form.control} name="taxRate" label="IVA (%)" inputMode="decimal" />
              {!product && (
                <TextField control={form.control} name="currentStock" label="Stock inicial" inputMode="decimal" />
              )}
              <TextField control={form.control} name="minStockAlert" label="Stock mínimo" inputMode="decimal" />
            </div>
            {product && (
              <Controller
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <Switch id={`active-${product.id}`} checked={field.value} onCheckedChange={field.onChange} />
                    <FieldLabel htmlFor={`active-${product.id}`}>Disponible para la venta</FieldLabel>
                  </Field>
                )}
              />
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando…" : product ? "Guardar cambios" : overwrites ? "Actualizar existente" : "Crear producto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
