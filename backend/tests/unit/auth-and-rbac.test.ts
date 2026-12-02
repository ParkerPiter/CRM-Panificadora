import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env';
import {
  createAuthenticateMiddleware,
  requireRoles,
} from '../../src/middlewares/auth.middleware';
import { ForbiddenError, UnauthorizedError } from '../../src/utils/errors';

function makeMockReq(headers: Record<string, string> = {}): Request {
  return { headers } as unknown as Request;
}

describe('Authentication & RBAC Middlewares', () => {
  it('rejects requests without Bearer token', async () => {
    const prisma = { user: { findUnique: vi.fn() } } as never;
    const middleware = createAuthenticateMiddleware({ prisma });
    const next = vi.fn() as unknown as NextFunction;

    await middleware(makeMockReq(), {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('rejects requests immediately if user was soft-deleted or deactivated', async () => {
    const token = jwt.sign(
      {
        sub: 'user-1',
        username: 'vendedor1',
        email: 'v1@test.local',
        fullName: 'Vendedor Uno',
        role: 'VENDEDOR',
        type: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );

    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-1',
          username: 'vendedor1',
          email: 'v1@test.local',
          fullName: 'Vendedor Uno',
          role: 'VENDEDOR',
          isActive: false,
          deletedAt: new Date(),
        }),
      },
    } as never;

    const middleware = createAuthenticateMiddleware({ prisma });
    const next = vi.fn();

    await middleware(makeMockReq({ authorization: `Bearer ${token}` }), {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('allows active user and populates req.user', async () => {
    const token = jwt.sign(
      {
        sub: 'user-2',
        username: 'conta1',
        email: 'c1@test.local',
        fullName: 'Contabilidad Uno',
        role: 'CONTABILIDAD',
        type: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );

    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-2',
          username: 'conta1',
          email: 'c1@test.local',
          fullName: 'Contabilidad Uno',
          role: 'CONTABILIDAD',
          isActive: true,
          deletedAt: null,
        }),
      },
    } as never;

    const middleware = createAuthenticateMiddleware({ prisma });
    const req = makeMockReq({ authorization: `Bearer ${token}` });
    const next = vi.fn();

    await middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user?.role).toBe('CONTABILIDAD');
  });

  it('enforces RBAC roles strictly', () => {
    const guard = requireRoles('SUPERADMIN', 'CONTABILIDAD');
    const req = {
      user: {
        id: 'u1',
        username: 'v1',
        email: 'v1@local',
        fullName: 'Vendedor',
        role: 'VENDEDOR',
      },
    } as unknown as Request;
    const next = vi.fn();

    guard(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });
});
