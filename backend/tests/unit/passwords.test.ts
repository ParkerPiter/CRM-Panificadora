import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import type { MailerService } from '../../src/infrastructure/mailer.service';
import { ChangePasswordSchema, NewPasswordSchema } from '../../src/schemas/api.schemas';
import { AuthService } from '../../src/services/auth.service';
import { UsersService } from '../../src/services/users.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

async function setup() {
  const prisma = createInMemoryPrisma();
  const sendPasswordResetEmail = vi.fn().mockResolvedValue(true);
  const mailer: MailerService = { sendSupportEmail: vi.fn(), sendPasswordResetEmail };
  const auth = new AuthService(prisma, mailer);
  const users = new UsersService(prisma);
  const hash = await bcrypt.hash('Clave1234', 4);
  const mk = (username: string, role: 'SUPERADMIN' | 'VENDEDOR') =>
    prisma.user.create({
      data: { username, email: `${username}@real.test`, passwordHash: hash, fullName: username, role },
    });
  const admin = await mk('admin', 'SUPERADMIN');
  const seller = await mk('seller', 'VENDEDOR');
  return { prisma, auth, users, admin, seller, sendPasswordResetEmail };
}

describe('Cambio de contraseña propia', () => {
  it('exige la clave actual, rechaza la misma y cierra las demás sesiones', async () => {
    const { prisma, auth, seller } = await setup();
    const a = await auth.login('seller', 'Clave1234');
    const b = await auth.login('seller', 'Clave1234');

    await expect(
      auth.changePassword(seller.id, { currentPassword: 'mala', newPassword: 'Nueva5678' })
    ).rejects.toMatchObject({ code: 'current_password_invalid', statusCode: 400 });
    await expect(
      auth.changePassword(seller.id, { currentPassword: 'Clave1234', newPassword: 'Clave1234' })
    ).rejects.toMatchObject({ code: 'same_password' });

    await auth.changePassword(seller.id, {
      currentPassword: 'Clave1234',
      newPassword: 'Nueva5678',
      refreshToken: a.refreshToken,
    });

    await expect(auth.login('seller', 'Clave1234')).rejects.toThrow();
    await expect(auth.login('seller', 'Nueva5678')).resolves.toBeTruthy();
    await expect(auth.refresh(a.refreshToken)).resolves.toBeTruthy(); // la sesión actual sigue
    await expect(auth.refresh(b.refreshToken)).rejects.toMatchObject({ code: 'invalid_refresh_token' });
    expect((await prisma.user.findUnique({ where: { id: seller.id } }))!.mustChangePassword).toBe(false);
  });

  it('la clave nueva necesita letra y número', () => {
    expect(NewPasswordSchema.safeParse('sololetras').success).toBe(false);
    expect(NewPasswordSchema.safeParse('12345678').success).toBe(false);
    expect(NewPasswordSchema.safeParse('abc12345').success).toBe(true);
    expect(ChangePasswordSchema.safeParse({ currentPassword: 'x', newPassword: 'abc12345' }).success).toBe(true);
  });
});

describe('Olvidé mi contraseña', () => {
  it('responde igual exista o no el correo y solo envía a usuarios activos', async () => {
    const { auth, sendPasswordResetEmail } = await setup();
    const known = await auth.requestPasswordReset('seller@real.test');
    const unknown = await auth.requestPasswordReset('nadie@real.test');
    expect(known).toEqual(unknown);
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    expect(sendPasswordResetEmail.mock.calls[0]![0].link).toContain('/auth/v1/restablecer?token=');
  });

  it('el enlace sirve una sola vez, cambia la clave y cierra sesiones', async () => {
    const { auth, sendPasswordResetEmail } = await setup();
    const session = await auth.login('seller', 'Clave1234');
    await auth.requestPasswordReset('seller@real.test');
    const token = new URL(sendPasswordResetEmail.mock.calls[0]![0].link).searchParams.get('token')!;

    await auth.resetPasswordWithToken(token, 'Otra98765');
    await expect(auth.login('seller', 'Otra98765')).resolves.toBeTruthy();
    await expect(auth.refresh(session.refreshToken)).rejects.toThrow();
    await expect(auth.resetPasswordWithToken(token, 'Tercera123')).rejects.toMatchObject({
      code: 'invalid_reset_token',
    });
  });

  it('un enlace nuevo invalida el anterior y uno vencido no sirve', async () => {
    const { prisma, auth, sendPasswordResetEmail } = await setup();
    await auth.requestPasswordReset('seller@real.test');
    await auth.requestPasswordReset('seller@real.test');
    const tokenOf = (n: number) =>
      new URL(sendPasswordResetEmail.mock.calls[n]![0].link).searchParams.get('token')!;
    await expect(auth.resetPasswordWithToken(tokenOf(0), 'Otra98765')).rejects.toMatchObject({
      code: 'invalid_reset_token',
    });
    await prisma.passwordResetToken.updateMany({ where: {}, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(auth.resetPasswordWithToken(tokenOf(1), 'Otra98765')).rejects.toMatchObject({
      code: 'invalid_reset_token',
    });
  });

  it('no envía a usuarios dados de baja', async () => {
    const { users, auth, admin, seller, sendPasswordResetEmail } = await setup();
    await users.softDeleteUser(seller.id, admin.id);
    await auth.requestPasswordReset('seller@real.test');
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });
});

describe('Gestión de usuarios por el Superadmin', () => {
  it('restablece con clave temporal, obliga a cambiarla y no sirve sobre uno mismo', async () => {
    const { prisma, auth, users, admin, seller } = await setup();
    const session = await auth.login('seller', 'Clave1234');
    await expect(users.resetPassword(admin.id, admin.id)).rejects.toMatchObject({
      code: 'cannot_reset_own_password',
    });

    const { temporaryPassword } = await users.resetPassword(seller.id, admin.id);
    expect(temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/);
    expect(temporaryPassword).toMatch(/\d/);
    await expect(auth.login('seller', 'Clave1234')).rejects.toThrow();
    const login = await auth.login('seller', temporaryPassword);
    expect(login.user.mustChangePassword).toBe(true);
    await expect(auth.refresh(session.refreshToken)).rejects.toThrow();

    await auth.changePassword(seller.id, {
      currentPassword: temporaryPassword,
      newPassword: 'Definitiva9',
      refreshToken: login.refreshToken,
    });
    expect((await prisma.user.findUnique({ where: { id: seller.id } }))!.mustChangePassword).toBe(false);
  });

  it('reactiva a un usuario dado de baja', async () => {
    const { auth, users, admin, seller } = await setup();
    await expect(users.reactivateUser(seller.id)).rejects.toMatchObject({ code: 'user_already_active' });
    await users.softDeleteUser(seller.id, admin.id);
    await expect(auth.login('seller', 'Clave1234')).rejects.toThrow();
    await users.reactivateUser(seller.id);
    await expect(auth.login('seller', 'Clave1234')).resolves.toBeTruthy();
  });

  it('edita nombre y correo, y avisa si el correo ya existe', async () => {
    const { users, admin, seller } = await setup();
    const updated = await users.updateUser(seller.id, admin.id, { fullName: 'Nuevo Nombre', email: 'NUEVO@real.test' });
    expect(updated.fullName).toBe('Nuevo Nombre');
    expect(updated.email).toBe('nuevo@real.test');
    await expect(users.updateUser(seller.id, admin.id, { email: 'admin@real.test' })).rejects.toMatchObject({
      code: 'email_taken',
    });
  });

  it('protege el propio rol y al último Superadmin activo', async () => {
    const { auth, users, admin, seller } = await setup();
    await expect(users.updateUser(admin.id, admin.id, { role: 'VENDEDOR' })).rejects.toMatchObject({
      code: 'cannot_change_own_role',
    });
    await expect(users.softDeleteUser(admin.id, admin.id)).rejects.toMatchObject({ code: 'cannot_self_delete' });

    // Con un solo Superadmin activo, otro Superadmin no puede quitarle el rol ni darlo de baja.
    const second = await users.createUser({
      username: 'admin2', email: 'a2@real.test', password: 'Clave1234', fullName: 'A2', role: 'SUPERADMIN',
    });
    await users.softDeleteUser(admin.id, second.id);
    await expect(users.softDeleteUser(second.id, seller.id)).rejects.toMatchObject({ code: 'last_superadmin' });
    await expect(users.updateUser(second.id, seller.id, { role: 'VENDEDOR' })).rejects.toMatchObject({
      code: 'last_superadmin',
    });

    // Cambiar el rol de otra persona cierra sus sesiones.
    const session = await auth.login('seller', 'Clave1234');
    await users.updateUser(seller.id, second.id, { role: 'CONTABILIDAD' });
    await expect(auth.refresh(session.refreshToken)).rejects.toThrow();
  });
});
