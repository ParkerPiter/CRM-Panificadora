import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SupportEmailPayload {
  to: string;
  subject: string;
  text: string;
}

export interface PasswordResetEmailPayload {
  to: string;
  fullName: string;
  link: string;
  expiresInMinutes: number;
}

export interface MailerService {
  sendSupportEmail(payload: SupportEmailPayload): Promise<boolean>;
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<boolean>;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export class NodemailerService implements MailerService {
  /** Correo de recuperación por la API de Resend. Sin RESEND_API_KEY no se envía (en desarrollo se imprime el enlace). */
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<boolean> {
    if (!env.RESEND_API_KEY) {
      if (env.NODE_ENV !== 'production') {
        console.log(`[password-reset] RESEND_API_KEY no configurada. Enlace para ${payload.to}: ${payload.link}`);
      }
      return false;
    }

    const text = [
      `Hola ${payload.fullName},`,
      '',
      'Recibimos una solicitud para restablecer tu contraseña de Panificadora Santa Cruz.',
      `Usa este enlace (vence en ${payload.expiresInMinutes} minutos y sirve una sola vez):`,
      payload.link,
      '',
      'Si no fuiste tú, ignora este mensaje: tu contraseña no cambia.',
    ].join('\n');
    const html =
      `<p>Hola ${escapeHtml(payload.fullName)},</p>` +
      '<p>Recibimos una solicitud para restablecer tu contraseña de Panificadora Santa Cruz.</p>' +
      `<p><a href="${escapeHtml(payload.link)}">Restablecer mi contraseña</a></p>` +
      `<p>El enlace vence en ${payload.expiresInMinutes} minutos y sirve una sola vez.</p>` +
      '<p>Si no fuiste tú, ignora este mensaje: tu contraseña no cambia.</p>';

    return this.sendViaResend({ to: payload.to, subject: 'Restablece tu contraseña', text, html });
  }

  /** Envío por la API de Resend. Nunca lanza; devuelve si Resend aceptó el correo. */
  private async sendViaResend(mail: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<boolean> {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.RESEND_FROM,
          to: [mail.to],
          subject: mail.subject,
          text: mail.text,
          ...(mail.html ? { html: mail.html } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.error('Resend rejected the email', response.status, await response.text().catch(() => ''));
      }
      return response.ok;
    } catch (error) {
      console.error('Resend email failed', (error as Error).message);
      return false;
    }
  }

  async sendSupportEmail(payload: SupportEmailPayload): Promise<boolean> {
    // Con clave de Resend los tickets salen por su API; si no, por SMTP (compatibilidad).
    if (env.RESEND_API_KEY) {
      return this.sendViaResend(payload);
    }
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
