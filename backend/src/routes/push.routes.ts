import { Router } from 'express';
import { validateBody } from '../middlewares/validate.middleware';
import { PushSubscribeSchema, PushUnsubscribeSchema } from '../schemas/api.schemas';
import type { PushService } from '../services/push.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendCreated, sendSuccess } from '../utils/response';

export function createPushRouter(pushService: PushService): Router {
  const router = Router();

  router.get('/public-key', (_req, res) => {
    return sendSuccess(res, { enabled: pushService.enabled, publicKey: pushService.publicKey });
  });

  router.post(
    '/subscribe',
    validateBody(PushSubscribeSchema),
    asyncHandler(async (req, res) => {
      await pushService.subscribe(req.user!.id, req.body);
      return sendCreated(res, { subscribed: true }, '/api/push/subscribe');
    })
  );

  router.delete(
    '/subscribe',
    validateBody(PushUnsubscribeSchema),
    asyncHandler(async (req, res) => {
      await pushService.unsubscribe(req.user!.id, req.body.endpoint);
      return sendSuccess(res, { subscribed: false });
    })
  );

  return router;
}
