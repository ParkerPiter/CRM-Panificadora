import { Router } from 'express';
import { requireRoles } from '../middlewares/auth.middleware';
import { validateBody, validateUuidParam } from '../middlewares/validate.middleware';
import { CreateUserSchema, UpdateUserSchema } from '../schemas/api.schemas';
import type { UsersService } from '../services/users.service';
import type { UserRole } from '../types/domain';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePagination } from '../utils/pagination';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createUsersRouter(usersService: UsersService): Router {
  const router = Router();

  router.get(
    '/',
    requireRoles('SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const role = typeof req.query.role === 'string' ? (req.query.role as UserRole) : undefined;
      const includeInactive = req.query.includeInactive === 'true';

      const { items, total } = await usersService.listUsers(skip, take, {
        role,
        includeInactive,
      });

      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.post(
    '/',
    requireRoles('SUPERADMIN'),
    validateBody(CreateUserSchema),
    asyncHandler(async (req, res) => {
      const created = await usersService.createUser(req.body);
      return sendCreated(res, created, `/api/users/${created.id}`);
    })
  );

  router.patch(
    '/:id',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(UpdateUserSchema),
    asyncHandler(async (req, res) => {
      const updated = await usersService.updateUser(req.params.id!, req.user!.id, req.body);
      return sendSuccess(res, updated);
    })
  );

  router.post(
    '/:id/reactivate',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const user = await usersService.reactivateUser(req.params.id!);
      return sendSuccess(res, user);
    })
  );

  router.post(
    '/:id/reset-password',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const result = await usersService.resetPassword(req.params.id!, req.user!.id);
      res.setHeader('Cache-Control', 'no-store');
      return sendSuccess(res, result);
    })
  );

  router.delete(
    '/:id',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const deactivated = await usersService.softDeleteUser(req.params.id!, req.user!.id);
      return sendSuccess(res, deactivated);
    })
  );

  return router;
}
