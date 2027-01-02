import type { PrismaClient } from '@prisma/client';
import webpush from 'web-push';
import { env } from '../config/env';
import type { NotificationType } from '../types/domain';

export interface PushConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface PushPayload {
  title: string;
  body: string;
  type: NotificationType;
  url: string;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}

type SendFn = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string
) => Promise<unknown>;

/**
 * Destino al abrir el aviso. Solo la venta (edición decidida o pago vencido) y devoluciones, que
 * puede abrir cualquier rol que recibe esos avisos; el resto lleva a la bandeja.
 */
export function pushUrlFor(type: NotificationType, referenceId: string | null): string {
  if (
    (type === 'PAYMENT_OVERDUE' ||
      type === 'EDIT_DECISION' ||
      type === 'SALE_PENDING' ||
      type === 'SALE_APPROVED' ||
      type === 'SALE_REJECTED' ||
      type === 'DELIVERY_CONFIRMED') &&
    referenceId
  ) {
    return `/dashboard/ventas/${referenceId}`;
  }
  if (type === 'DEVOLUCION') return '/dashboard/devoluciones';
  return '/dashboard/notificaciones';
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function pushConfigFromEnv(): PushConfig {
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || `mailto:${env.SUPPORT_EMAIL}`,
  };
}

export class PushService {
  private readonly send: SendFn;
  readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly config: PushConfig = pushConfigFromEnv(),
    sender?: SendFn
  ) {
    let enabled = Boolean(config.publicKey && config.privateKey);
    if (!sender && enabled) {
      try {
        webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
      } catch (error) {
        // Una clave o contacto mal escrito no debe impedir que el backend arranque.
        console.error('Push disabled: invalid VAPID configuration:', (error as Error).message);
        enabled = false;
      }
    }
    this.enabled = enabled;
    if (sender) {
      this.send = sender;
    } else {
      this.send = (subscription, payload) =>
        webpush.sendNotification(subscription, payload, { TTL: 60 * 60 * 24 });
    }
  }

  get publicKey(): string {
    return this.config.publicKey;
  }

  /** Guarda (o reasigna) la suscripción de este dispositivo al usuario actual. */
  async subscribe(userId: string, input: PushSubscriptionInput) {
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint: input.endpoint },
    });
    const data = {
      userId,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent ?? null,
    };
    if (existing) {
      // El mismo dispositivo con otra cuenta: el aviso pasa a la cuenta que está usando ahora.
      return this.prisma.pushSubscription.update({ where: { id: existing.id }, data });
    }
    return this.prisma.pushSubscription.create({ data: { endpoint: input.endpoint, ...data } });
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  /** Envía a todos los dispositivos del usuario. Nunca lanza: un fallo de push no debe romper una venta. */
  async sendToUser(userId: string, payload: PushPayload): Promise<void> {
    if (!this.enabled) return;
    try {
      const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
      const body = JSON.stringify({
        title: truncate(payload.title, 80),
        body: truncate(payload.body, 140),
        type: payload.type,
        url: payload.url,
      });
      await Promise.all(
        subscriptions.map(async (sub) => {
          try {
            await this.send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body);
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              await this.prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
            } else {
              console.error('Push send failed', status ?? (error as Error).message);
            }
          }
        })
      );
    } catch (error) {
      console.error('Push dispatch failed', (error as Error).message);
    }
  }
}
