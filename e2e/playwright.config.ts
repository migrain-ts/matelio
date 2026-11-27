import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  retries: process.env.CI ? 1 : 0,
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: 'http://localhost:3000',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'pnpm --filter @matelio/api start',
      url: 'http://localhost:3001/health',
      env: {
        DATABASE_URL:
          process.env.DATABASE_URL ?? 'postgresql://matelio:matelio@localhost:5432/matelio',
        REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
        WEB_ORIGIN: 'http://localhost:3000',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
    },
    {
      command: 'pnpm --filter @matelio/web start',
      url: 'http://localhost:3000',
      env: {
        API_URL: 'http://localhost:3001',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
  ],
});
