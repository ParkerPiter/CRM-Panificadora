import { Router } from 'express';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import {
  ChangePasswordSchema,
  ForgotPasswordSchema,
  LoginSchema,
  LogoutSchema,
  RefreshTokenSchema,
  ResetPasswordSchema,
} from '../schemas/api.schemas';
import type { AuthService } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendNoContent, sendSuccess } from '../utils/response';

export function createAuthRouter(
  authService: AuthService,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware').createAuthenticateMiddleware>
): Router {
  const router = Router();

  router.post(
    '/login',
    authRateLimiter,
    validateBody(LoginSchema),
    asyncHandler(async (req, res) => {
      const identifier = req.body.identifier ?? req.body.email ?? req.body.username;
      const result = await authService.login(identifier, req.body.password);
      return sendSuccess(res, result, 200);
    })
  );

  router.post(
    '/refresh',
    authRateLimiter,
    validateBody(RefreshTokenSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.refresh(req.body.refreshToken);
      return sendSuccess(res, result, 200);
    })
  );

  router.post(
    '/logout',
    authenticate,
    validateBody(LogoutSchema),
    asyncHandler(async (req, res) => {
      await authService.logout(req.user!.id, req.body.refreshToken);
      return sendNoContent(res);
    })
  );

  router.post(
    '/change-password',
    authRateLimiter,
    authenticate,
    validateBody(ChangePasswordSchema),
    asyncHandler(async (req, res) => {
      await authService.changePassword(req.user!.id, req.body);
      return sendNoContent(res);
    })
  );

  router.post(
    '/forgot-password',
    authRateLimiter,
    validateBody(ForgotPasswordSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.requestPasswordReset(req.body.email);
      return sendSuccess(res, result, 200);
    })
  );

  router.post(
    '/reset-password',
    authRateLimiter,
    validateBody(ResetPasswordSchema),
    asyncHandler(async (req, res) => {
      await authService.resetPasswordWithToken(req.body.token, req.body.newPassword);
      return sendNoContent(res);
    })
  );

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
      const profile = await authService.getProfile(req.user!.id);
      return sendSuccess(res, profile);
    })
  );

  return router;
}
