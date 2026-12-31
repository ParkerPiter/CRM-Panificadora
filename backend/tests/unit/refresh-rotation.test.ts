import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/services/auth.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

async function setup() {
  const prisma = createInMemoryPrisma();
  const auth = new AuthService(prisma);
  await prisma.user.create({
    data: {
      username: 'seller',
      email: 'seller@real.test',
      passwordHash: await bcrypt.hash('Clave1234', 4),
      fullName: 'Seller',
      role: 'VENDEDOR',
    },
  });
  return { prisma, auth };
}

describe('Rotación del refresh token', () => {
  it('dos renovaciones simultáneas con el mismo token no cierran la sesión', async () => {
    const { auth } = await setup();
    const session = await auth.login('seller', 'Clave1234');

    const [a, b] = await Promise.all([auth.refresh(session.refreshToken), auth.refresh(session.refreshToken)]);

    expect(a.refreshToken).not.toBe(b.refreshToken);
    await expect(auth.refresh(a.refreshToken)).resolves.toBeTruthy();
    await expect(auth.refresh(b.refreshToken)).resolves.toBeTruthy();
  });

  it('reutilizar un token ya cambiado, pasada la ventana de gracia, se rechaza', async () => {
    const { prisma, auth } = await setup();
    const session = await auth.login('seller', 'Clave1234');
    await auth.refresh(session.refreshToken);

    await prisma.refreshToken.updateMany({
      where: { rotatedAt: { not: null } },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'invalid_refresh_token' });
  });

  it('un token cerrado con logout no se acepta ni dentro de la ventana de gracia', async () => {
    const { prisma, auth } = await setup();
    const session = await auth.login('seller', 'Clave1234');
    const user = (await prisma.user.findFirst({ where: { username: 'seller' } }))!;

    await auth.logout(user.id, session.refreshToken);
    await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'invalid_refresh_token' });
  });

  it('un token vencido se rechaza', async () => {
    const { prisma, auth } = await setup();
    const session = await auth.login('seller', 'Clave1234');
    await prisma.refreshToken.updateMany({ where: {}, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'invalid_refresh_token' });
  });
});
