import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'
import { API_PORT, WEB_ORIGIN, WEB_PORT } from './tests/e2e/env'

/**
 * Browser tests run against an ISOLATED stack started by Playwright:
 *   backend  http://localhost:4100  -> PostgreSQL agentforge_test, Redis db 15
 *   frontend http://localhost:5174  -> VITE_API_BASE_URL points at that backend
 * Never the development servers (4000 / 5173) or the development database.
 *
 * Uses the locally installed Google Chrome (channel "chrome"); no browser
 * download is required. Override with PW_CHANNEL=msedge if Chrome is absent.
 */

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://agentforge:agentforge_dev@localhost:5432/agentforge_test'
const TEST_REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/15'

const dbName = (() => {
  try {
    return new URL(TEST_DATABASE_URL).pathname.slice(1)
  } catch {
    return ''
  }
})()
if (!/^[a-z0-9_]+_test$/.test(dbName)) {
  throw new Error(`E2E tests require a database whose name ends in "_test" (got "${dbName || 'unknown'}").`)
}

const channel = process.env.PW_CHANNEL ?? 'chrome'

// Generated per run; never a real secret and never reused.
const E2E_CREDENTIAL_KEY = randomBytes(32).toString('base64')

export default defineConfig({
  testDir: './tests/e2e',
  // Runs after the web servers start: warms Vite so the first tests do not time out.
  globalSetup: './tests/e2e/global-setup.ts',
  outputDir: './test-results',
  fullyParallel: true,
  // Bounded so a cold Vite dev server is not flooded on first load.
  workers: process.env.CI ? 2 : 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: WEB_ORIGIN,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], channel, viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: [
    {
      name: 'api',
      cwd: './backend',
      command: 'npm run test:db:setup && node --import tsx src/server.ts',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(API_PORT),
        DATABASE_URL: TEST_DATABASE_URL,
        TEST_DATABASE_URL,
        REDIS_URL: TEST_REDIS_URL,
        CORS_ORIGIN: WEB_ORIGIN,
        LOG_LEVEL: 'warn',
        AUTH_RATE_LIMIT_MAX: '500',
        RATE_LIMIT_MAX: '10000',
        // Four browsers, the first dev-server compile and the sign-ups all start together,
        // and on a busy machine opening a database connection then takes longer than the
        // usual 3 s. Requests wait longer here instead of answering 500.
        DB_CONNECT_TIMEOUT_MS: '20000',
        // Execution stays disabled in E2E until a dedicated engine fixture exists.
        ENGINE_INTERNAL_TOKEN: '',
        // Never the developer's own Cardano address: payments here are always practice ones.
        PLATFORM_CARDANO_ADDRESS: '',
        CARDANO_ALLOW_SIMULATION: 'false',
        // Step 7: throwaway per-run credential key (test DB only); no fallback routing.
        AI_CREDENTIAL_ENCRYPTION_KEY: E2E_CREDENTIAL_KEY,
        AI_FALLBACK_PROVIDER: '',
        AI_FALLBACK_MODEL: '',
        AI_SECOND_FALLBACK_PROVIDER: '',
        AI_SECOND_FALLBACK_MODEL: '',
      },
    },
    {
      name: 'web',
      // --bypass-lock: allow this isolated instance alongside a developer's own dev server on 5173.
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: WEB_ORIGIN,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...process.env, VITE_API_BASE_URL: `http://localhost:${API_PORT}/api/v1` },
    },
  ],
})
