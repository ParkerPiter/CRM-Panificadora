import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationTypeBadge } from "@/components/notifications/notification-type";
import { formatDate } from "@/lib/format";
import { cn } from "cn";
import { listNotifications } from "@/server/data/notifications";
import { requireAccess } from "@/server/session";
import type { ApiNotification, UserRole } from "@/types/api";

import { EditDecisionButtons } from "../ventas/_components/edit-decision-buttons";
import { MarkReadButton, NotificationFilter } from "./_components/notification-controls";

export const metadata: Metadata = { title: "Notificaciones | Panificadora Santa Cruz" };

/** A dónde lleva cada aviso, si el rol puede abrirlo. */
function linkFor({ type, referenceId }: ApiNotification, role: UserRole) {
  if (type === "EDIT_DECISION" && referenceId) return { href: `/dashboard/ventas/${referenceId}`, label: "Ver venta" };
  // Aquí el referenceId es la venta; en EDIT_REQUEST es la solicitud.
  if ((type === "PAYMENT_OVERDUE" ||
      type === "SALE_PENDING" ||
      type === "SALE_APPROVED" ||
      type === "SALE_REJECTED" ||
      type === "DELIVERY_CONFIRMED") &&
    referenceId) return { href: `/dashboard/ventas/${referenceId}`, label: "Ver venta" };
  if (type === "DEVOLUCION") return { href: "/dashboard/devoluciones", label: "Ver devoluciones" };
  if (type === "LOW_STOCK" && role !== "VENDEDOR") return { href: "/dashboard/inventario", label: "Ver inventario" };
  if (type === "CLIENT_NO_CREDIT" || type === "CLIENT_CREDIT_UPDATED") {
    return { href: "/dashboard/cartera", label: "Ver cartera" };
  }
  return null;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const { user } = await requireAccess("/dashboard/notificaciones");
  const unreadOnly = (await searchParams).filtro === "sin-leer";
  const { data, meta } = await listNotifications(unreadOnly);

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-xl">Notificaciones</CardTitle>
        <CardDescription>
          {meta.total > data.length ? `Las ${data.length} más recientes de ${meta.total}.` : "Los avisos para tu rol."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <NotificationFilter unreadOnly={unreadOnly} />
        {data.length === 0 && (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {unreadOnly ? "No tienes avisos sin leer." : "Todavía no hay avisos."}
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {data.map((notification) => {
            const link = linkFor(notification, user.role);
            // La solicitud de edición se responde aquí; el aviso no trae el id de la venta.
            const canDecide =
              notification.type === "EDIT_REQUEST" &&
              !notification.isRead &&
              notification.referenceId &&
              user.role !== "VENDEDOR";

            return (
              <li
                key={notification.id}
                className={cn("flex flex-col gap-2 rounded-lg border p-3 text-sm", !notification.isRead && "bg-muted/40")}
              >
                <div className="flex items-start gap-2">
                  {!notification.isRead && (
                    <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" aria-hidden="true" />
                  )}
                  <div className="flex min-w-0 flex-col items-start gap-1 break-words">
                    <NotificationTypeBadge type={notification.type} />
                    <h2 className={cn(!notification.isRead && "font-medium")}>
                      {!notification.isRead && <span className="sr-only">Sin leer: </span>}
                      {notification.title}
                    </h2>
                    <p className="text-muted-foreground">{notification.message}</p>
                    <p className="text-muted-foreground text-xs">{formatDate(notification.createdAt)}</p>
                  </div>
                </div>
                {canDecide && (
                  <EditDecisionButtons requestId={notification.referenceId!} />
                )}
                {(link || !notification.isRead) && (
                  <div className="flex flex-wrap justify-end gap-2">
                    {link && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={link.href}>{link.label}</Link>
                      </Button>
                    )}
                    {!notification.isRead && <MarkReadButton id={notification.id} title={notification.title} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
