"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Check, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatBs, formatUsd, formatUsdPrice } from "@/lib/format";
import { calculateSaleTotals, roundTo, totalInBs } from "@/lib/money";
import { PROOF_ACCEPT, proofError } from "@/lib/proof";
import { cn } from "cn";
import type { ApiClient, ApiProduct, SaleType } from "@/types/api";

import { createSaleAction, updateSaleAction } from "../actions";

const STEPS = ["Cliente", "Productos", "Vista previa", "Comprobante"];
const SALE_TYPE_OPTIONS = [
  ["REGULAR", "Venta regular"],
  ["ADICIONAL", "Adicional"],
] as const;

export type WizardClient = Pick<ApiClient, "id" | "name" | "taxId" | "creditLevel">;

export interface EditingSale {
  id: string;
  clientId: string;
  saleType: SaleType;
  quantities: Record<string, string>;
  hasProof: boolean;
}

interface SaleWizardProps {
  clients: WizardClient[];
  products: ApiProduct[];
  rate: number;
  /** El comprobante es obligatorio para el Vendedor en ventas de contado. */
  isSeller: boolean;
  initialClientId?: string;
  sale?: EditingSale;
}

const toNumber = (value: string) => Number(value.replace(",", "."));
const creditDaysOf = (client?: WizardClient) =>
  client?.creditLevel?.isActive ? (client.creditLevel.creditDays ?? 0) : 0;
const matches = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase());

export function SaleWizard({ clients, products, rate, isSeller, initialClientId, sale }: SaleWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [clientId, setClientId] = React.useState(sale?.clientId ?? initialClientId ?? "");
  const [saleType, setSaleType] = React.useState<SaleType>(sale?.saleType ?? "REGULAR");
  const [quantities, setQuantities] = React.useState<Record<string, string>>(sale?.quantities ?? {});
  const [clientQuery, setClientQuery] = React.useState("");
  const [productQuery, setProductQuery] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const client = clients.find((candidate) => candidate.id === clientId);
  const creditDays = creditDaysOf(client);
  const proofRequired = isSeller && creditDays === 0 && !sale?.hasProof;

  const lines = products.flatMap((product) => {
    const quantity = roundTo(toNumber(quantities[product.id] ?? ""));
    if (!(quantity > 0)) return [];
    const unitPriceUsd = Number(product.unitPriceUsd);
    return [{ product, quantity, unitPriceUsd, taxRate: Number(product.taxRate) }];
  });
  const totals = calculateSaleTotals(lines);
  const missingProducts = Object.keys(sale?.quantities ?? {}).filter(
    (id) => !products.some((product) => product.id === id),
  ).length;

  function problemAt(current: number): string {
    if (current === 0 && !client) return "Elige un cliente para continuar.";
    if (current === 1) {
      if (Object.values(quantities).some((value) => value && !(toNumber(value) >= 0))) {
        return "Revisa las cantidades: solo números positivos.";
      }
      if (!lines.length) return "Agrega al menos un producto.";
    }
    if (current === 3) {
      if (file) return proofError(file) ?? "";
      if (proofRequired) return "Adjunta el comprobante: las ventas de contado lo necesitan.";
    }
    return "";
  }

  function goTo(next: number) {
    setError("");
    // El archivo elegido se pierde al salir del paso: el campo se vuelve a crear vacío.
    setFile(null);
    setStep(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function submit() {
    const form = new FormData();
    const items = lines.map((line) => ({ productId: line.product.id, quantity: line.quantity }));
    form.set("payload", JSON.stringify({ clientId, saleType, items }));
    if (file) form.set("proof", file);

    startTransition(async () => {
      const result = sale ? await updateSaleAction(sale.id, form) : await createSaleAction(form);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.warning) toast.warning(result.warning);
      else toast.success(sale ? "Venta reenviada para aprobación." : "Venta enviada para aprobación.");
      router.push(`/dashboard/ventas/${result.id}`);
    });
  }

  function next() {
    const problem = problemAt(step);
    if (problem) setError(problem);
    else if (step === STEPS.length - 1) submit();
    else goTo(step + 1);
  }

  function setQuantity(productId: string, value: string) {
    setError("");
    setQuantities((current) => ({ ...current, [productId]: value }));
  }

  const visibleClients = clients.filter((candidate) => matches(`${candidate.name} ${candidate.taxId}`, clientQuery));
  const visibleProducts = products.filter((product) => matches(`${product.name} ${product.sku}`, productQuery));
  const isLastStep = step === STEPS.length - 1;
  const submitLabel = sale ? "Reenviar venta" : "Enviar venta";

  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="flex flex-col gap-2">
        <div className="flex gap-1" aria-hidden="true">
          {STEPS.map((name, index) => (
            <span key={name} className={cn("h-1 flex-1 rounded-full", index <= step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="font-medium outline-none">
          <span className="text-muted-foreground font-normal">
            Paso {step + 1} de {STEPS.length} ·{" "}
          </span>
          {STEPS[step]}
        </h2>
      </div>

      {step === 0 && (
        <div className="flex flex-col gap-4">
          <RadioGroup
            aria-label="Tipo de venta"
            value={saleType}
            onValueChange={(value) => setSaleType(value as SaleType)}
            className="grid grid-cols-2 gap-2"
          >
            {SALE_TYPE_OPTIONS.map(([value, label]) => (
              <FieldLabel key={value} htmlFor={`type-${value}`}>
                <Field orientation="horizontal">
                  <RadioGroupItem id={`type-${value}`} value={value} />
                  <span>{label}</span>
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>

          {sale ? (
            <p className="rounded-lg border p-3 text-sm">
              Cliente: <span className="font-medium">{client?.name ?? "—"}</span>. No se puede cambiar al editar.
            </p>
          ) : (
            <>
              <Input
                type="search"
                aria-label="Buscar cliente por nombre o RIF"
                placeholder="Buscar cliente por nombre o RIF"
                value={clientQuery}
                onChange={(event) => setClientQuery(event.target.value)}
              />
              <RadioGroup
                aria-label="Cliente"
                value={clientId}
                onValueChange={(value) => {
                  setError("");
                  setClientId(value);
                }}
                className="max-h-96 gap-2 overflow-y-auto"
              >
                {visibleClients.map((candidate) => (
                  <FieldLabel key={candidate.id} htmlFor={`client-${candidate.id}`}>
                    <Field orientation="horizontal">
                      <RadioGroupItem id={`client-${candidate.id}`} value={candidate.id} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="font-medium">{candidate.name}</span>
                        <span className="text-muted-foreground text-xs">{candidate.taxId}</span>
                      </span>
                      <Badge variant="outline">
                        {creditDaysOf(candidate) > 0 ? `${creditDaysOf(candidate)} días` : "Contado"}
                      </Badge>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
              {!visibleClients.length && (
                <p className="text-muted-foreground py-4 text-center text-sm">
                  Ningún cliente coincide. Puedes registrarlo en Cartera de clientes.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-3">
          {missingProducts > 0 && (
            <p className="text-destructive text-sm">
              {missingProducts === 1
                ? "Un producto de esta venta ya no está activo y se quitará al reenviar."
                : `${missingProducts} productos de esta venta ya no están activos y se quitarán al reenviar.`}
            </p>
          )}
          <Input
            type="search"
            aria-label="Buscar producto por nombre o SKU"
            placeholder="Buscar producto por nombre o SKU"
            value={productQuery}
            onChange={(event) => setProductQuery(event.target.value)}
          />
          <ul className="flex flex-col gap-2">
            {visibleProducts.map((product) => {
              const value = quantities[product.id] ?? "";
              const quantity = toNumber(value) || 0;
              return (
                <li
                  key={product.id}
                  className={cn("flex items-center gap-3 rounded-lg border p-3", quantity > 0 && "border-primary")}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                    <span className="font-medium">{product.name}</span>
                    <span className="text-muted-foreground">
                      {formatUsdPrice(product.unitPriceUsd)}
                      {Number(product.taxRate) > 0 ? ` + IVA ${Number(product.taxRate)}%` : " · exento"}
                    </span>
                    {Number(product.currentStock) <= 0 && (
                      <span className="text-destructive text-xs">Sin existencias</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-lg"
                      aria-label={`Quitar una unidad de ${product.name}`}
                      disabled={quantity <= 0}
                      onClick={() => setQuantity(product.id, quantity > 1 ? String(roundTo(quantity - 1)) : "")}
                    >
                      <Minus />
                    </Button>
                    <Input
                      className="h-9 w-14 text-center"
                      inputMode="decimal"
                      aria-label={`Cantidad de ${product.name}`}
                      placeholder="0"
                      value={value}
                      onChange={(event) => setQuantity(product.id, event.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-lg"
                      aria-label={`Agregar una unidad de ${product.name}`}
                      onClick={() => setQuantity(product.id, String(roundTo(quantity + 1)))}
                    >
                      <Plus />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {!visibleProducts.length && (
            <p className="text-muted-foreground py-4 text-center text-sm">Ningún producto coincide.</p>
          )}
        </div>
      )}

      {step === 2 && client && (
        <div className="flex flex-col gap-3 text-sm">
          <div className="rounded-lg border p-3">
            <p className="font-medium">{client.name}</p>
            <p className="text-muted-foreground">
              {saleType === "ADICIONAL" ? "Adicional" : "Venta regular"} ·{" "}
              {creditDays > 0 ? `Crédito a ${creditDays} días` : "Contado"}
            </p>
          </div>
          <ul className="divide-y rounded-lg border">
            {lines.map((line, index) => (
              <li key={line.product.id} className="flex justify-between gap-3 p-3">
                <span className="min-w-0">
                  {line.product.name}
                  <span className="text-muted-foreground block">
                    {line.quantity} × {formatUsdPrice(line.unitPriceUsd)}
                  </span>
                </span>
                <span className="tabular-nums">{formatUsd(String(totals.items[index].subtotalUsd))}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1 rounded-lg border p-3 tabular-nums">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{formatUsd(String(totals.subtotalUsd))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">IVA</dt>
              <dd>{formatUsd(String(totals.taxUsd))}</dd>
            </div>
            <div className="flex justify-between text-base font-medium">
              <dt>Total</dt>
              <dd>{formatUsd(String(totals.totalUsd))}</dd>
            </div>
            <div className="text-muted-foreground flex justify-between gap-2">
              <dt>Aprox. hoy (tasa {rate})</dt>
              <dd>{formatBs(String(totalInBs(totals.items, rate)))}</dd>
            </div>
          </dl>
          <p className="text-muted-foreground">El monto en bolívares se fija con la tasa del día en que se apruebe.</p>
        </div>
      )}

      {step === 3 && (
        <Field className="gap-1.5">
          <FieldLabel htmlFor="proof">Comprobante de pago {proofRequired ? "(obligatorio)" : "(opcional)"}</FieldLabel>
          <Input
            id="proof"
            type="file"
            accept={PROOF_ACCEPT}
            className="h-auto py-2"
            onChange={(event) => {
              const chosen = event.target.files?.[0] ?? null;
              setFile(chosen);
              setError(chosen ? (proofError(chosen) ?? "") : "");
            }}
          />
          <FieldDescription>
            Captura de transferencia o Pago Móvil. JPG, PNG o PDF de hasta 5 MB.
            {sale?.hasProof && " Si no eliges otro, se conserva el actual."}
          </FieldDescription>
          {file && (
            <p className="flex items-center gap-2 text-sm">
              <Check className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-all">{file.name}</span>
            </p>
          )}
        </Field>
      )}

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 border-t pt-3">
        {step > 0 && (
          <p className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {lines.length} {lines.length === 1 ? "producto" : "productos"}
            </span>
            <span className="font-medium tabular-nums">{formatUsd(String(totals.totalUsd))}</span>
          </p>
        )}
        <div className="flex justify-between gap-2">
          <Button type="button" variant="outline" disabled={step === 0 || isPending} onClick={() => goTo(step - 1)}>
            <ChevronLeft />
            Atrás
          </Button>
          <Button type="button" disabled={isPending} onClick={next}>
            {isPending ? "Enviando…" : isLastStep ? submitLabel : "Continuar"}
            {!isLastStep && <ChevronRight />}
          </Button>
        </div>
      </div>
    </div>
  );
}
