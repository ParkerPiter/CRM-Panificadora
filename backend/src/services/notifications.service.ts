import type { Prisma, PrismaClient } from '@prisma/client';
import type { NotificationType, UserRole } from '../types/domain';
import { NotFoundError } from '../utils/errors';

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: string | null;
}

export class NotificationsService {
  constructor(private readonly prisma: PrismaClient) {}

  async notifyRoles(
    db: DbClient,
    roles: UserRole[],
    payload: CreateNotificationInput
  ): Promise<void> {
    const recipients = await db.user.findMany({
      where: {
        role: { in: roles },
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });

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
