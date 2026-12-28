import { chromium, type FullConfig } from '@playwright/test'
import { WEB_ORIGIN } from './env'

/**
 * Warms the Vite dev server before any test runs. On a cold start Vite
 * transforms every module on first request; doing that once, serially, keeps
 * the first parallel tests from timing out while it compiles.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const channel = config.projects[0]?.use.channel
  const browser = await chromium.launch({ channel })
  try {
    const page = await browser.newPage()
    // The landing page plus the sign-in page pull in the public and auth module graphs;
    // the app shell's modules load on the protected route before it redirects.
    for (const path of ['/', '/home', '/app/advisor', '/signin', '/app/developer', '/marketplace', '/docs']) {
      await page.goto(`${WEB_ORIGIN}${path}`, { waitUntil: 'networkidle', timeout: 120_000 })
    }
  } finally {
    await browser.close()
  }
}
