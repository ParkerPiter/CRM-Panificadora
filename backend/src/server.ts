import { createApp } from './app';
import { env } from './config/env';
import { disconnectPrisma, getPrismaClient } from './config/prisma';

async function bootstrap(): Promise<void> {
  const prisma = getPrismaClient();
  const app = createApp({ prisma });

  const server = app.listen(env.PORT, () => {
    console.log(`CRM Panificadora Backend running on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (): Promise<void> => {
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
