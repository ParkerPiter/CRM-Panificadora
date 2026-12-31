import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env';
import { NodemailerService } from '../../src/infrastructure/mailer.service';

describe('MailerService (soporte por Resend)', () => {
  const originalFetch = globalThis.fetch;
  const originalKey = env.RESEND_API_KEY;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.RESEND_API_KEY = originalKey;
  });

  it('envía el ticket por la API de Resend cuando hay RESEND_API_KEY', async () => {
    env.RESEND_API_KEY = 're_test_key';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '' });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const ok = await new NodemailerService().sendSupportEmail({
      to: 'gabriel.leal.n1@gmail.com',
      subject: 'Ticket',
      text: 'Hola',
    });

    expect(ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    expect(JSON.parse(init.body as string).to).toEqual(['gabriel.leal.n1@gmail.com']);
  });

  it('devuelve false si Resend rechaza el correo', async () => {
    env.RESEND_API_KEY = 're_test_key';
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue({ ok: false, status: 403, text: async () => 'forbidden' }) as unknown as typeof fetch;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const ok = await new NodemailerService().sendSupportEmail({ to: 'a@b.c', subject: 's', text: 't' });
    expect(ok).toBe(false);
  });
});
