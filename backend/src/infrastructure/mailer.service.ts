import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SupportEmailPayload {
  to: string;
  subject: string;
  text: string;
}

export interface MailerService {
  sendSupportEmail(payload: SupportEmailPayload): Promise<boolean>;
}

export class NodemailerService implements MailerService {
  async sendSupportEmail(payload: SupportEmailPayload): Promise<boolean> {
    if (!env.SMTP_HOST) {
      return false;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        ...(env.SMTP_USER
          ? {
              auth: {
                user: env.SMTP_USER,
                pass: env.SMTP_PASS,
              },
            }
          : {}),
      });

      await transporter.sendMail({
        from: env.SMTP_FROM,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
      });

      return true;
    } catch {
      return false;
    }
  }
}
