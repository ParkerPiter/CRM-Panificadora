import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import type { AuthenticatedUser, JwtAccessPayload, UserRole } from '../types/domain';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export interface AuthMiddlewareDeps {
  prisma: PrismaClient;
  accessSecret?: string;
}

/**
 * Validates the Bearer JWT access token, checks TTL expiration, and verifies
 * against the database that the user remains active and not soft-deleted.
 */
export function createAuthenticateMiddleware(deps: AuthMiddlewareDeps) {
  const secret = deps.accessSecret ?? env.JWT_ACCESS_SECRET;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header', 'missing_token');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Empty Bearer token', 'missing_token');
      }

      let decoded: JwtAccessPayload;
      try {
        decoded = jwt.verify(token, secret) as JwtAccessPayload;
      } catch {
        throw new UnauthorizedError('Invalid or expired access token', 'invalid_token');
      }

      if (decoded.type !== 'access' || !decoded.sub) {
        throw new UnauthorizedError('Invalid token payload', 'invalid_token');
      }

      const dbUser = await deps.prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
          id: true,
          username: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          deletedAt: true,
        },
      });

      if (!dbUser || !dbUser.isActive || dbUser.deletedAt !== null) {
        throw new UnauthorizedError('User account is inactive or deactivated', 'account_inactive');
      }

      req.user = {
        id: dbUser.id,
        username: dbUser.username,
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: dbUser.role as UserRole,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Enforces Role-Based Access Control (RBAC) for protected endpoints.
 */
export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required', 'unauthorized'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ForbiddenError(
          `Role ${req.user.role} is not authorized to perform this action`,
          'forbidden'
        )
      );
      return;
    }

    next();
  };
}
