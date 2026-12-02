import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './tests/ui',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    browserName: 'chromium',
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE || undefined,
    launchOptions: {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined},
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run start -- --port 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: false,
    timeout: 60_000,
    // Public/auth UI tests never call Atlas or Google, even when .env.local is populated.
    env: process.env.PLAYWRIGHT_STORAGE_STATE ? {} : {
      MONGODB_URI: 'mongodb://127.0.0.1:27099/animarth_test_unreachable', MONGODB_DB_NAME: 'animarth_test_unreachable',
      OWNER_EMAIL: 'private-owner@example.invalid', GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-only-not-a-credential', BETTER_AUTH_SECRET: 'test-only-secret-that-is-at-least-32-characters',
      BETTER_AUTH_URL: 'http://127.0.0.1:3100',
    },
  },
});
