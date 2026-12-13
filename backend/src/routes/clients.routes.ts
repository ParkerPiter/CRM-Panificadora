import { Router } from 'express';
import { requireRoles } from '../middlewares/auth.middleware';
import { validateBody, validateUuidParam } from '../middlewares/validate.middleware';
import {
  CreateClientSchema,
  CreateCreditLevelSchema,
  UpdateClientSchema,
  UpdateCreditLevelSchema,
} from '../schemas/api.schemas';
import type { ClientsService } from '../services/clients.service';
import type { CreditLevelsService } from '../services/credit-levels.service';
import type { ReturnsService } from '../services/returns.service';
import type { UsersService } from '../services/users.service';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePagination } from '../utils/pagination';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createClientsRouter(
  clientsService: ClientsService,
  returnsService: ReturnsService
): Router {
  const router = Router();

  router.get(
    '/',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const sellerId = typeof req.query.sellerId === 'string' ? req.query.sellerId : undefined;
      const hasCreditLevel =
        req.query.hasCreditLevel === 'true'
          ? true
          : req.query.hasCreditLevel === 'false'
            ? false
            : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;

      const { items, total } = await clientsService.listAll(skip, take, {
        sellerId,
        hasCreditLevel,
        q,
      });

      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.post(
    '/',
    requireRoles('VENDEDOR', 'CONTABILIDAD', 'SUPERADMIN'),
    validateBody(CreateClientSchema),
    asyncHandler(async (req, res) => {
      const created = await clientsService.create(req.body, req.user!);
      return sendCreated(res, created, `/api/clients/${created.id}`);
    })
  );

  router.patch(
    '/:id',
    requireRoles('VENDEDOR', 'CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(UpdateClientSchema),
    asyncHandler(async (req, res) => {
      const updated = await clientsService.update(req.params.id!, req.body, req.user!);
      return sendSuccess(res, updated);
    })
  );

  router.get(
    '/:id/return-eligible-sales',
    requireRoles('VENDEDOR', 'SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const eligible = await returnsService.getEligibleSalesForClient(req.params.id!, req.user!);
      return sendSuccess(res, eligible);
    })
  );

  return router;
}

export function createSellersRouter(
  clientsService: ClientsService,
  usersService: UsersService
): Router {
  const router = Router();

  router.get(
    '/',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const { items, total } = await usersService.listUsers(skip, take, {
        role: 'VENDEDOR',
        includeInactive: req.query.includeInactive === 'true',
      });
      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.get(
    '/:id/clients',
    requireRoles('VENDEDOR', 'CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const { items, total } = await clientsService.listBySeller(
        req.params.id!,
        req.user!,
        skip,
        take
      );
      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  return router;
}

export function createCreditLevelsRouter(creditLevelsService: CreditLevelsService): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const includeInactive = req.query.includeInactive === 'true';
      const levels = await creditLevelsService.list(includeInactive);
      return sendSuccess(res, levels);
    })
  );

  router.post(
    '/',
    requireRoles('SUPERADMIN'),
    validateBody(CreateCreditLevelSchema),
    asyncHandler(async (req, res) => {
      const created = await creditLevelsService.create(req.body);
      return sendCreated(res, created, `/api/credit-levels/${created.id}`);
    })
  );

  router.patch(
    '/:id',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(UpdateCreditLevelSchema),
    asyncHandler(async (req, res) => {
      const updated = await creditLevelsService.update(req.params.id!, req.body);
      return sendSuccess(res, updated);
    })
  );

  return router;
}
