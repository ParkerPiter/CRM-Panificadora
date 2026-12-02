import { Router } from 'express';
import { requireRoles } from '../middlewares/auth.middleware';
import {
  validateBody,
  validateQuery,
  validateUuidParam,
} from '../middlewares/validate.middleware';
import { CreateReturnSchema, ReturnsFilterQuerySchema } from '../schemas/api.schemas';
import type { ReturnsService } from '../services/returns.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createReturnsRouter(returnsService: ReturnsService): Router {
  const router = Router();

  router.post(
    '/',
    requireRoles('VENDEDOR', 'SUPERADMIN'),
    validateBody(CreateReturnSchema),
    asyncHandler(async (req, res) => {
      const created = await returnsService.createReturn(req.body, req.user!);
      return sendCreated(res, created, `/api/returns/${created.id}`);
    })
  );

  router.get(
    '/',
    validateQuery(ReturnsFilterQuerySchema),
    asyncHandler(async (req, res) => {
      const q = req.query as unknown as {
        page: number;
        per_page: number;
        status?: import('../types/domain').ReturnStatus;
        clientId?: string;
        sellerId?: string;
      };
      const skip = (q.page - 1) * q.per_page;
      const { items, total } = await returnsService.listReturns(
        skip,
        q.per_page,
        {
          status: q.status,
          clientId: q.clientId,
          sellerId: q.sellerId,
        },
        req.user!
      );
      return sendPaginated(res, req, items, total, q.page, q.per_page);
    })
  );

  router.patch(
    '/:id/review',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const reviewed = await returnsService.reviewReturn(req.params.id!, req.user!);
      return sendSuccess(res, reviewed);
    })
  );

  return router;
}
