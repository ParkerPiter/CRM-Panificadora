import { Router } from 'express';
import { requireRoles } from '../middlewares/auth.middleware';
import { validateBody, validateUuidParam } from '../middlewares/validate.middleware';
import {
  CreateProductSchema,
  LoadInventorySchema,
  UpdateProductSchema,
} from '../schemas/api.schemas';
import type { InventoryService } from '../services/inventory.service';
import type { ProductsService } from '../services/products.service';
import type { MovementType } from '../types/domain';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePagination } from '../utils/pagination';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createProductsRouter(productsService: ProductsService): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const includeInactive = req.query.includeInactive === 'true';
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const { items, total } = await productsService.list(skip, take, includeInactive, q);
      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.post(
    '/',
    requireRoles('SUPERADMIN'),
    validateBody(CreateProductSchema),
    asyncHandler(async (req, res) => {
      const product = await productsService.createOrUpdate(req.body, req.user!.id);
      return sendCreated(res, product, `/api/products/${product.id}`);
    })
  );

  router.patch(
    '/:id',
    requireRoles('SUPERADMIN'),
    validateUuidParam('id'),
    validateBody(UpdateProductSchema),
    asyncHandler(async (req, res) => {
      const updated = await productsService.update(req.params.id!, req.body);
      return sendSuccess(res, updated);
    })
  );

  return router;
}

export function createInventoryRouter(inventoryService: InventoryService): Router {
  const router = Router();

  router.post(
    '/load',
    requireRoles('SUPERADMIN'),
    validateBody(LoadInventorySchema),
    asyncHandler(async (req, res) => {
      const movement = await inventoryService.loadStock(req.body, req.user!.id);
      return sendSuccess(res, movement, 200);
    })
  );

  router.get(
    '/movements',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
      const movementType =
        typeof req.query.movementType === 'string'
          ? (req.query.movementType as MovementType)
          : undefined;
      const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined;
      const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined;

      const { items, total } = await inventoryService.listMovements(skip, take, {
        productId,
        movementType,
        from,
        to,
      });
      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.get(
    '/realtime',
    requireRoles('CONTABILIDAD', 'SUPERADMIN'),
    asyncHandler(async (req, res) => {
      const lowStockOnly = req.query.lowStockOnly === 'true';
      const stock = await inventoryService.getRealtimeInventory(lowStockOnly);
      return sendSuccess(res, stock);
    })
  );

  return router;
}
