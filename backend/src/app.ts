import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { PrismaClient } from '@prisma/client';
import { env } from './config/env';
import { NodemailerService, type MailerService } from './infrastructure/mailer.service';
import { PdfKitService, type PdfService } from './infrastructure/pdf.service';
import { createStorageService, type StorageService } from './infrastructure/storage.service';
import { createAuthenticateMiddleware } from './middlewares/auth.middleware';
import { errorHandler } from './middlewares/error.middleware';
import { apiRateLimiter } from './middlewares/rateLimit.middleware';
import { createAuthRouter } from './routes/auth.routes';
import { createInventoryRouter, createProductsRouter } from './routes/catalog-inventory.routes';
import {
  createClientsRouter,
  createCreditLevelsRouter,
  createSellersRouter,
} from './routes/clients.routes';
import {
  createDashboardRouter,
  createExchangeRateRouter,
  createNotificationsRouter,
  createPaymentAlertsRouter,
  createStorageRouter,
  createSupportRouter,
} from './routes/operations.routes';
import { PaymentAlertsService } from './services/payment-alerts.service';
import { createPushRouter } from './routes/push.routes';
import { createReturnsRouter } from './routes/returns.routes';
import {
  createEditRequestsRouter,
  createInvoicesRouter,
  createSalesRouter,
} from './routes/sales.routes';
import { createUsersRouter } from './routes/users.routes';
import { AuthService } from './services/auth.service';
import { ClientsService } from './services/clients.service';
import { CreditLevelsService } from './services/credit-levels.service';
import { DashboardService } from './services/dashboard.service';
import { EditRequestsService } from './services/edit-requests.service';
import {
  ExchangeRateService,
  type ExternalRateFetcher,
} from './services/exchange-rate.service';
import { InventoryService } from './services/inventory.service';
import { NotificationsService } from './services/notifications.service';
import { ProductsService } from './services/products.service';
import { PushService } from './services/push.service';
import { ReturnsService } from './services/returns.service';
import { SalesService } from './services/sales.service';
import { SupportService } from './services/support.service';
import { UsersService } from './services/users.service';
import { sendError, sendSuccess } from './utils/response';

export interface AppDependencies {
  prisma: PrismaClient;
  storageService?: StorageService;
  pdfService?: PdfService;
  mailerService?: MailerService;
  exchangeRateFetcher?: ExternalRateFetcher;
  pushService?: PushService;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  // Detrás del proxy de Railway: sin esto el límite de peticiones cuenta la IP del proxy, no la del usuario.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(apiRateLimiter);

  const storageService = deps.storageService ?? createStorageService();
  const pdfService = deps.pdfService ?? new PdfKitService();
  const mailerService = deps.mailerService ?? new NodemailerService();

  const pushService = deps.pushService ?? new PushService(deps.prisma);
  const notificationsService = new NotificationsService(deps.prisma, pushService);
  const paymentAlertsService = new PaymentAlertsService(deps.prisma, notificationsService);
  const authService = new AuthService(deps.prisma, mailerService);
  const usersService = new UsersService(deps.prisma);
  const creditLevelsService = new CreditLevelsService(deps.prisma);
  const clientsService = new ClientsService(deps.prisma, notificationsService);
  const productsService = new ProductsService(deps.prisma);
  const inventoryService = new InventoryService(deps.prisma, notificationsService);
  const exchangeRateService = new ExchangeRateService(deps.prisma, deps.exchangeRateFetcher);
  const salesService = new SalesService(
    deps.prisma,
    exchangeRateService,
    notificationsService,
    pdfService,
    storageService,
    paymentAlertsService
  );
  const editRequestsService = new EditRequestsService(deps.prisma, notificationsService);
  const returnsService = new ReturnsService(deps.prisma, notificationsService);
  const dashboardService = new DashboardService(deps.prisma, exchangeRateService);
  const supportService = new SupportService(deps.prisma, mailerService);

  const authenticate = createAuthenticateMiddleware({ prisma: deps.prisma });

  app.get('/health', (_req, res) => {
    return sendSuccess(res, {
      status: 'ok',
      service: 'crm-panificadora-backend',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(authService, authenticate));
  app.use('/api/users', authenticate, createUsersRouter(usersService));
  app.use('/api/clients', authenticate, createClientsRouter(clientsService, returnsService));
  app.use('/api/sellers', authenticate, createSellersRouter(clientsService, usersService));
  app.use('/api/credit-levels', authenticate, createCreditLevelsRouter(creditLevelsService));
  app.use('/api/products', authenticate, createProductsRouter(productsService));
  app.use('/api/inventory', authenticate, createInventoryRouter(inventoryService));
  app.use('/api/sales', authenticate, createSalesRouter(salesService, editRequestsService));
  app.use('/api/edit-requests', authenticate, createEditRequestsRouter(editRequestsService));
  app.use('/api/invoices', authenticate, createInvoicesRouter(salesService));
  app.use('/api/exchange-rate', authenticate, createExchangeRateRouter(exchangeRateService));
  app.use('/api/notifications', authenticate, createNotificationsRouter(notificationsService));
  app.use('/api/push', authenticate, createPushRouter(pushService));
  app.use('/api/payment-alerts', authenticate, createPaymentAlertsRouter(paymentAlertsService));
  app.use('/api/dashboard', authenticate, createDashboardRouter(dashboardService));
  app.use('/api/returns', authenticate, createReturnsRouter(returnsService));
  app.use('/api/support', authenticate, createSupportRouter(supportService));
  app.use('/api/storage', authenticate, createStorageRouter(storageService));

  app.use((_req, res) => {
    return sendError(res, 404, 'not_found', 'Endpoint not found');
  });

  app.use(errorHandler);

  return app;
}
