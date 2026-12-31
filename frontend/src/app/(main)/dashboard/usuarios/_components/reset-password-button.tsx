"use client";

import * as React from "react";

import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { resetUserPasswordAction } from "../actions";

export function ResetPasswordButton({ userId, fullName }: { userId: string; fullName: string }) {
  const [isPending, startTransition] = React.useTransition();
  const [temporaryPassword, setTemporaryPassword] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const onConfirm = () => {
    startTransition(async () => {
      const result = await resetUserPasswordAction(userId);
      if (result.ok) setTemporaryPassword(result.temporaryPassword);
      else toast.error(result.message);
    });
  };

  const close = () => {
    // Al cerrar se olvida la clave: no se puede volver a ver.
    setTemporaryPassword(null);
    setCopied(false);
  };

  const copy = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      toast.error("No se pudo copiar. Selecciónala y cópiala a mano.");
    }
  };

  return (
    <>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="sm" disabled={isPending} aria-label={`Restablecer la contraseña de ${fullName}`}>
            Restablecer
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Restablecer la contraseña de {fullName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se creará una clave temporal que verás una sola vez. Sus sesiones se cerrarán y tendrá que elegir una
              contraseña nueva al entrar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onConfirm}>
              Restablecer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={temporaryPassword !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Clave temporal de {fullName}</DialogTitle>
            <DialogDescription>
              Compártela por un canal seguro. Solo se muestra ahora: si la pierdes, vuelve a restablecer.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <code
              data-testid="temporary-password"
              className="bg-muted flex-1 rounded-md px-3 py-2 text-center font-mono text-lg tracking-wider select-all"
            >
              {temporaryPassword}
            </code>
            <Button variant="outline" size="icon" onClick={copy} aria-label="Copiar clave temporal">
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={close}>Listo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
