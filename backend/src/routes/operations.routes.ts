import path from 'node:path';
import { Router } from 'express';
import type { StorageService } from '../infrastructure/storage.service';
import { requireRoles } from '../middlewares/auth.middleware';
import { validateBody, validateUuidParam } from '../middlewares/validate.middleware';
import { ExchangeRateOverrideSchema, SupportTicketSchema } from '../schemas/api.schemas';
import type { DashboardService } from '../services/dashboard.service';
import type { ExchangeRateService } from '../services/exchange-rate.service';
import type { NotificationsService } from '../services/notifications.service';
import type { SupportService } from '../services/support.service';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePagination } from '../utils/pagination';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';

export function createExchangeRateRouter(exchangeRateService: ExchangeRateService): Router {
  const router = Router();

  router.get(
    '/today',
    asyncHandler(async (_req, res) => {
      const rate = await exchangeRateService.getTodayRate();
      return sendSuccess(res, rate);
    })
  );

  router.post(
    '/override',
    requireRoles('SUPERADMIN'),
    validateBody(ExchangeRateOverrideSchema),
    asyncHandler(async (req, res) => {
      const rate = await exchangeRateService.overrideTodayRate(
        req.body.usdToBs,
        req.body.sourceLabel
      );
      return sendSuccess(res, rate);
    })
  );

  return router;
}

export function createNotificationsRouter(notificationsService: NotificationsService): Router {
  const router = Router();

  router.get(
    '/stream',
    (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      res.write(`event: connected\ndata: ${JSON.stringify({ userId: req.user!.id })}\n\n`);

      const unsubscribe = notificationsService.subscribe(req.user!.id, (event) => {
        res.write(`event: notification\ndata: ${JSON.stringify(event)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        res.write(': heartbeat\n\n');
      }, 25000);
      heartbeat.unref();

      req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
        res.end();
      });
    }
  );

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePagination(req.query as Record<string, unknown>);
      const unreadOnly = req.query.unreadOnly === 'true';
      const { items, total } = await notificationsService.listForUser(
        req.user!.id,
        skip,
        take,
        unreadOnly
      );
      return sendPaginated(res, req, items, total, page, perPage);
    })
  );

  router.patch(
    '/:id/read',
    validateUuidParam('id'),
    asyncHandler(async (req, res) => {
      const updated = await notificationsService.markAsRead(req.params.id!, req.user!.id);
      return sendSuccess(res, updated);
    })
  );

  return router;
}

export function createDashboardRouter(dashboardService: DashboardService): Router {
  const router = Router();

  router.get(
    '/summary',
    requireRoles('SUPERADMIN'),
    asyncHandler(async (_req, res) => {
      const summary = await dashboardService.getSummary();
      return sendSuccess(res, summary);
    })
  );

  return router;
}

export function createSupportRouter(supportService: SupportService): Router {
  const router = Router();

  router.post(
    '/',
    validateBody(SupportTicketSchema),
    asyncHandler(async (req, res) => {
      const ticket = await supportService.submitTicket(req.body, req.user!);
      return sendCreated(res, ticket, `/api/support/${ticket.id}`);
    })
  );

  return router;
}

export function createStorageRouter(storageService: StorageService): Router {
  const router = Router();

  router.get(
    '/:folder/:filename',
    asyncHandler(async (req, res) => {
      const folder = req.params.folder!;
      const filename = req.params.filename!;
      const buffer = await storageService.getBuffer(`${folder}/${filename}`);
      const ext = path.extname(filename).toLowerCase();
      const contentType =
        ext === '.pdf'
          ? 'application/pdf'
          : ext === '.png'
            ? 'image/png'
            : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      return res.status(200).send(buffer);
    })
  );

  return router;
}
