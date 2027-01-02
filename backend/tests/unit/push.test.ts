import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsService } from '../../src/services/notifications.service';
import { PushService, pushUrlFor } from '../../src/services/push.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

const config = { publicKey: 'pub', privateKey: 'priv', subject: 'mailto:test@example.com' };
const keys = { p256dh: 'p256dh-key-123456', auth: 'auth-key-123456' };

async function setup(sender = vi.fn().mockResolvedValue({})) {
  const prisma = createInMemoryPrisma();
  const push = new PushService(prisma, config, sender);
  const user = await prisma.user.create({
    data: { username: 'u', email: 'u@local', passwordHash: 'h', fullName: 'U', role: 'VENDEDOR' },
  });
  return { prisma, push, sender, user };
}

describe('Push notifications', () => {
  it('guarda la suscripción y la reasigna si el mismo dispositivo cambia de cuenta', async () => {
    const { prisma, push, user } = await setup();
    const other = await prisma.user.create({
      data: { username: 'o', email: 'o@local', passwordHash: 'h', fullName: 'O', role: 'VENDEDOR' },
    });
    await push.subscribe(user.id, { endpoint: 'https://push.example/1', keys });
    await push.subscribe(other.id, { endpoint: 'https://push.example/1', keys });
    const all = await prisma.pushSubscription.findMany({});
    expect(all).toHaveLength(1);
    expect(all[0].userId).toBe(other.id);
  });

  it('envía solo a los dispositivos del usuario y recorta el texto', async () => {
    const { push, sender, user } = await setup();
    await push.subscribe(user.id, { endpoint: 'https://push.example/1', keys });
    await push.sendToUser(user.id, {
      title: 'T',
      body: 'x'.repeat(300),
      type: 'LOW_STOCK',
      url: '/dashboard/notificaciones',
    });
    expect(sender).toHaveBeenCalledTimes(1);
    const body = JSON.parse(sender.mock.calls[0][1]);
    expect(body.body.length).toBeLessThanOrEqual(140);
    expect(body.url).toBe('/dashboard/notificaciones');
  });

  it('borra la suscripción cuando el servicio responde 410 y no lanza error', async () => {
    const sender = vi.fn().mockRejectedValue({ statusCode: 410 });
    const { prisma, push, user } = await setup(sender);
    await push.subscribe(user.id, { endpoint: 'https://push.example/1', keys });
    await expect(
      push.sendToUser(user.id, { title: 'T', body: 'B', type: 'LOW_STOCK', url: '/' })
    ).resolves.toBeUndefined();
    expect(await prisma.pushSubscription.findMany({})).toHaveLength(0);
  });

  it('no envía nada si no hay claves VAPID', async () => {
    const prisma = createInMemoryPrisma();
    const sender = vi.fn();
    const push = new PushService(prisma, { publicKey: '', privateKey: '', subject: '' }, sender);
    expect(push.enabled).toBe(false);
    await push.sendToUser('x', { title: 'T', body: 'B', type: 'LOW_STOCK', url: '/' });
    expect(sender).not.toHaveBeenCalled();
  });

  it('desuscribir elimina solo el dispositivo indicado', async () => {
    const { prisma, push, user } = await setup();
    await push.subscribe(user.id, { endpoint: 'https://push.example/1', keys });
    await push.subscribe(user.id, { endpoint: 'https://push.example/2', keys });
    await push.unsubscribe(user.id, 'https://push.example/1');
    const left = await prisma.pushSubscription.findMany({});
    expect(left.map((s: { endpoint: string }) => s.endpoint)).toEqual(['https://push.example/2']);
  });

  it('pushUrlFor lleva a la venta en pagos vencidos y a la bandeja en el resto', () => {
    expect(pushUrlFor('PAYMENT_OVERDUE', 'abc')).toBe('/dashboard/ventas/abc');
    expect(pushUrlFor('SALE_PENDING', 'abc')).toBe('/dashboard/ventas/abc');
    expect(pushUrlFor('SALE_APPROVED', 'abc')).toBe('/dashboard/ventas/abc');
    expect(pushUrlFor('DELIVERY_CONFIRMED', 'abc')).toBe('/dashboard/ventas/abc');
    expect(pushUrlFor('LOW_STOCK', 'abc')).toBe('/dashboard/notificaciones');
  });
});

describe('NotificationsService + push', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('envía el push después de crear el aviso', async () => {
    const { prisma, push, sender, user } = await setup();
    await push.subscribe(user.id, { endpoint: 'https://push.example/1', keys });
    const notifications = new NotificationsService(prisma, push);
    await notifications.notifyUser(prisma, user.id, {
      type: 'LOW_STOCK',
      title: 'Stock bajo',
      message: 'Quedan pocas unidades',
      referenceId: null,
    });
    expect(sender).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(sender).toHaveBeenCalledTimes(1);
  });
});
