import { EventEmitter } from 'node:events';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { NotificationType, UserRole } from '../types/domain';
import { NotFoundError } from '../utils/errors';
import { type PushService, pushUrlFor } from './push.service';

/** Espera antes de enviar el push para que termine la transacción de quien creó el aviso. */
const PUSH_DELAY_MS = 1500;

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: string | null;
}

export interface RealtimeNotificationEvent {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  referenceId: string | null;
  createdAt: string;
}

export class NotificationsService {
  private readonly emitter = new EventEmitter();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly push?: PushService
  ) {
    this.emitter.setMaxListeners(0);
  }

  /**
   * Los avisos se crean a veces dentro de una transacción que aún puede revertirse. Por eso el push
   * se envía un poco después y solo si la notificación realmente quedó guardada.
   */
  private schedulePush(recipientId: string, payload: CreateNotificationInput): void {
    const push = this.push;
    if (!push?.enabled) return;
    const since = new Date(Date.now() - 1000);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const saved = await this.prisma.notification.findFirst({
            where: {
              recipientId,
              type: payload.type,
              referenceId: payload.referenceId ?? null,
              createdAt: { gte: since },
            },
          });
          if (!saved) return;
          await push.sendToUser(recipientId, {
            title: payload.title,
            body: payload.message,
            type: payload.type,
            url: pushUrlFor(payload.type, payload.referenceId ?? null),
          });
        } catch (error) {
          console.error('Push scheduling failed', (error as Error).message);
        }
      })();
    }, PUSH_DELAY_MS);
    timer.unref();
  }

  subscribe(
    userId: string,
    listener: (event: RealtimeNotificationEvent) => void
  ): () => void {
    const channel = `user:${userId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }

  private emitToUser(recipientId: string, payload: CreateNotificationInput): void {
    const event: RealtimeNotificationEvent = {
      recipientId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      referenceId: payload.referenceId ?? null,
      createdAt: new Date().toISOString(),
    };
    this.emitter.emit(`user:${recipientId}`, event);
  }

  async notifyRoles(
    db: DbClient,
    roles: UserRole[],
    payload: CreateNotificationInput,
    options: { excludeUserIds?: string[] } = {}
  ): Promise<void> {
    const found = await db.user.findMany({
      where: {
        role: { in: roles },
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    // Quien hizo la acción no necesita que se la avisen.
    const excluded = new Set(options.excludeUserIds ?? []);
    const recipients = found.filter((user) => !excluded.has(user.id));

    if (recipients.length === 0) {
      return;
    }

    await db.notification.createMany({
      data: recipients.map((user) => ({
        recipientId: user.id,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        referenceId: payload.referenceId ?? null,
      })),
    });

    for (const user of recipients) {
      this.emitToUser(user.id, payload);
      this.schedulePush(user.id, payload);
    }
  }

  async notifyUser(
    db: DbClient,
    recipientId: string,
    payload: CreateNotificationInput
  ): Promise<void> {
    await db.notification.create({
      data: {
        recipientId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        referenceId: payload.referenceId ?? null,
      },
    });

    this.emitToUser(recipientId, payload);
    this.schedulePush(recipientId, payload);
  }

  async listForUser(
    userId: string,
    skip: number,
    take: number,
    unreadOnly?: boolean
  ) {
    const where: Prisma.NotificationWhereInput = {
      recipientId: userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { items, total };
  }

  async markAsRead(notificationId: string, userId: string) {
    const existing = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!existing || existing.recipientId !== userId) {
      throw new NotFoundError('Notification not found', 'notification_not_found');
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }
}
