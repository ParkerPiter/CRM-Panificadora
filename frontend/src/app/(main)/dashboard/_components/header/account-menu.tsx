"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { Bell, BellOff, BellRing, Download, KeyRound, LifeBuoy, LogOut, Smartphone, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { clearDeviceData } from "@/components/pwa/device-cleanup";
import { isSoundEnabled, playNotificationSound, setSoundEnabled } from "@/components/pwa/notification-sound";
import { usePush } from "@/components/pwa/use-push";
import { usePwaInstall } from "@/components/pwa/use-pwa-install";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { getInitials } from "@/lib/utils";
import { logoutAction } from "@/server/session-actions";
import type { SessionUser } from "@/types/api";

export function AccountMenu({ user }: { readonly user: SessionUser }) {
  const [isPending, startTransition] = useTransition();
  const pwa = usePwaInstall();
  const push = usePush();
  const [soundOn, setSoundOn] = useState(true);
  useEffect(() => setSoundOn(isSoundEnabled()), []);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Abrir menú de cuenta" disabled={isPending}>
          <Avatar className="size-8 rounded-lg">
            <AvatarFallback>{getInitials(user.fullName)}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56 rounded-lg" side="bottom" align="end" sideOffset={4}>
        <DropdownMenuLabel className="grid text-sm leading-tight">
          <span className="truncate font-semibold">{user.fullName}</span>
          <span className="text-muted-foreground truncate text-xs font-normal">{ROLE_LABELS[user.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/dashboard/notificaciones">
              <Bell />
              Notificaciones
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard/cambiar-contrasena">
              <KeyRound />
              Cambiar contraseña
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard/soporte">
              <LifeBuoy />
              Soporte
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {pwa.canPrompt && (
          <DropdownMenuItem onSelect={() => void pwa.install()}>
            <Download />
            Instalar app
          </DropdownMenuItem>
        )}
        {pwa.isIos && (
          <DropdownMenuItem
            onSelect={() => toast.info("En Safari toca Compartir y luego «Añadir a pantalla de inicio».")}
          >
            <Smartphone />
            Instalar en iPhone
          </DropdownMenuItem>
        )}
        {push.serverEnabled && push.state === "off" && (
          <DropdownMenuItem
            onSelect={() =>
              void push.enable().then((problem) => {
                if (problem) toast.error(problem);
                else toast.success("Avisos activados en este dispositivo.");
              })
            }
          >
            <BellRing />
            Activar avisos en este dispositivo
          </DropdownMenuItem>
        )}
        {push.state === "on" && (
          <DropdownMenuItem
            onSelect={() => void push.disable().then(() => toast.info("Avisos desactivados en este dispositivo."))}
          >
            <BellOff />
            Desactivar avisos en este dispositivo
          </DropdownMenuItem>
        )}
        {push.serverEnabled && push.state === "needs-install" && (
          <DropdownMenuItem
            onSelect={() => toast.info("Para recibir avisos en iPhone, añade la app a la pantalla de inicio y ábrela desde ahí.")}
          >
            <BellRing />
            Avisos en iPhone
          </DropdownMenuItem>
        )}
        {push.serverEnabled && push.state === "denied" && (
          <DropdownMenuItem
            onSelect={() => toast.info("Los avisos están bloqueados. Actívalos en los ajustes del navegador para este sitio.")}
          >
            <BellOff />
            Avisos bloqueados
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            const next = !soundOn;
            setSoundEnabled(next);
            setSoundOn(next);
            if (next) playNotificationSound();
            toast.info(next ? "Sonido de avisos activado." : "Sonido de avisos desactivado.");
          }}
        >
          {soundOn ? <VolumeX /> : <Volume2 />}
          {soundOn ? "Silenciar sonido de avisos" : "Activar sonido de avisos"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            startTransition(async () => {
              await clearDeviceData();
              await logoutAction();
            })
          }
        >
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
