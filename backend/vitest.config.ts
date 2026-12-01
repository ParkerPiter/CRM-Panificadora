import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: 'test-access-secret-key-panificadora-santa-cruz',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-panificadora-santa-cruz',
      RETURN_WINDOW_DAYS: '5',
      EXCHANGE_RATE_FALLBACK_BS: '50.0000',
    },
  },
});
