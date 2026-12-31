import { createApp } from './app';
import { env } from './config/env';
import { disconnectPrisma, getPrismaClient } from './config/prisma';
import { PdfKitService } from './infrastructure/pdf.service';
import { createStorageService } from './infrastructure/storage.service';
import { ExchangeRateService } from './services/exchange-rate.service';
import { NotificationsService } from './services/notifications.service';
import { PaymentAlertsService } from './services/payment-alerts.service';
import { PushService } from './services/push.service';
import { SalesService } from './services/sales.service';
import { SchedulerService } from './services/scheduler.service';

async function bootstrap(): Promise<void> {
  const prisma = getPrismaClient();
  const app = createApp({ prisma });

  const exchangeRateService = new ExchangeRateService(prisma);
  const notificationsService = new NotificationsService(prisma, new PushService(prisma));
  const paymentAlertsService = new PaymentAlertsService(prisma, notificationsService);
  const salesService = new SalesService(
    prisma,
    exchangeRateService,
    notificationsService,
    new PdfKitService(),
    createStorageService(),
    paymentAlertsService
  );
  const scheduler = new SchedulerService(
    exchangeRateService,
    salesService,
    paymentAlertsService
  );
  scheduler.start();

  const server = app.listen(env.PORT, () => {
    console.log(`CRM Panificadora Backend running on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (): Promise<void> => {
    scheduler.stop();
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
