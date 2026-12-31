import { Router } from 'express';
import { requireRoles } from '../middlewares/auth.middleware';
import { proofUploadMiddleware } from '../middlewares/upload.middleware';
import {
  validateBody,
  validateQuery,
  validateUuidParam,
} from '../middlewares/validate.middleware';
import {
  ApproveSaleSchema,
  CreateSaleSchema,
  EditDecisionSchema,
  EditRequestSchema,
  ProofUrlSchema,
  SalesFilterQuerySchema,
  UpdateSaleSchema,
} from '../schemas/api.schemas';
import type { EditRequestsService } from '../services/edit-requests.service';
import type { SalesService } from '../services/sales.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createSalesRouter(
  salesService: SalesService,
  editRequestsService: EditRequestsService
): Router {
  const router = Router();

  router.post(
    '/',
    requireRoles('VENDEDOR', 'SUPERADMIN'),
    validateBody(CreateSaleSchema),
    asyncHandler(async (req, res) => {
      const created = await salesService.createSale(req.body, req.user!);
      return sendCreated(res, created, `/api/sales/${created.id}`);
    })
  );

  router.get(
    '/',
    validateQuery(SalesFilterQuerySchema),
    asyncHandler(async (req, res) => {
      const q = req.query as unknown as {
        page: number;
        per_page: number;
        from?: Date;
        to?: Date;
        productId?: string;
        clientId?: string;
        sellerId?: string;
        status?: import('../types/domain').SaleStatus;
        saleType?: import('../types/domain').SaleType;
      };
      const skip = (q.page - 1) * q.per_page;
      const { items, total } = await salesService.listSales(
        skip,
        q.per_page,
        {
          from: q.from,
          to: q.to,
          productId: q.productId,
          clientId: q.clientId,
          sellerId: q.sellerId,
          status: q.status,
          saleType: q.saleType,
        },
        req.user!
      );
      return sendPaginated(res, req, items, total, q.page, q.per_page);
    })
  );

  router.get(
    '/daily-by-seller',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const dateParam = typeof req.query.date === 'string' ? new Date(req.query.date) : undefined;
      const summary = await salesService.getDailyBySeller(dateParam);
      return sendSuccess(res, summary);
    })
  );

  router.get(
    '/:id',
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const sale = await salesService.getSaleById(req.params.id!, req.user!);
      return sendSuccess(res, sale);
    })
  );

  router.patch(
    '/:id',
    requireRoles('VENDEDOR', 'SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(UpdateSaleSchema),
    asyncHandler(async (req, res) => {
      const updated = await salesService.updateEditableSale(req.params.id!, req.body, req.user!);
      return sendSuccess(res, updated);
    })
  );

  router.post(
    '/:id/proof',
    requireRoles('VENDEDOR', 'SUPERADMIN'),
    validateUuidParam('id'),
    proofUploadMiddleware.single('file'),
    validateBody(ProofUrlSchema),
    asyncHandler(async (req, res) => {
      const result = await salesService.uploadPaymentProof(
        req.params.id!,
        {
          file: req.file,
          paymentProofUrl: req.body?.paymentProofUrl,
        },
        req.user!
      );
      return sendSuccess(res, result);
    })
  );

  router.post(
    '/:id/approve',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(ApproveSaleSchema),
    asyncHandler(async (req, res) => {
      const result = await salesService.approveOrRejectSale(req.params.id!, req.body, req.user!);
      return sendSuccess(res, result);
    })
  );

  router.post(
    '/mark-overdue',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (_req, res) => {
      const updatedCount = await salesService.markOverdueCreditSales();
      return sendSuccess(res, { updatedCount });
    })
  );

  router.post(
    '/:id/deliver',
    requireRoles('VENDEDOR', 'CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const delivered = await salesService.confirmDelivery(req.params.id!, req.user!);
      return sendSuccess(res, delivered);
    })
  );

  router.post(
    '/:id/edit-request',
    requireRoles('VENDEDOR'),
    validateUuidParam('id'),
    validateBody(EditRequestSchema),
    asyncHandler(async (req, res) => {
      const created = await editRequestsService.requestEdit(
        req.params.id!,
        req.body.reason,
        req.user!
      );
      return sendCreated(res, created, `/api/edit-requests/${created.id}`);
    })
  );

  return router;
}

export function createEditRequestsRouter(editRequestsService: EditRequestsService): Router {
  const router = Router();

  router.patch(
    '/:id/decision',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(EditDecisionSchema),
    asyncHandler(async (req, res) => {
      const updated = await editRequestsService.decide(
        req.params.id!,
        req.body.decision,
        req.user!
      );
      return sendSuccess(res, updated);
    })
  );

  return router;
}

export function createInvoicesRouter(salesService: SalesService): Router {
  const router = Router();

  router.get(
    '/:id/pdf',
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const { filename, buffer } = await salesService.getInvoicePdf(req.params.id!, req.user!);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      return res.status(200).send(buffer);
    })
  );

  return router;
}
