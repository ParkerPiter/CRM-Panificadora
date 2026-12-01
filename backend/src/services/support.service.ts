import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import type { MailerService } from '../infrastructure/mailer.service';
import type { AuthenticatedUser } from '../types/domain';

export interface CreateSupportTicketInput {
  title: string;
  message: string;
}

export class SupportService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly mailer: MailerService
  ) {}

  async submitTicket(input: CreateSupportTicketInput, actor: AuthenticatedUser) {
    const timestamp = new Date().toISOString();
    const subject = `[CRM Panificadora Soporte] ${input.title.trim()}`;
    const bodyText = [
      `Título: ${input.title.trim()}`,
      `Mensaje: ${input.message.trim()}`,
      '--- Metadatos Automáticos ---',
      `user_id: ${actor.id}`,
      `full_name: ${actor.fullName}`,
      `role: ${actor.role}`,
      `email: ${actor.email}`,
      `timestamp: ${timestamp}`,
    ].join('\n');

    const emailSent = await this.mailer.sendSupportEmail({
      to: env.SUPPORT_EMAIL,
      subject,
      text: bodyText,
    });

    const ticket = await this.prisma.supportTicket.create({
      data: {
        userId: actor.id,
        title: input.title.trim(),
        message: input.message.trim(),
        emailSent,
      },
    });

    return {
      ...ticket,
      metadata: {
        user_id: actor.id,
        full_name: actor.fullName,
        role: actor.role,
        email: actor.email,
        timestamp,
        target_email: env.SUPPORT_EMAIL,
      },
    };
  }
}
