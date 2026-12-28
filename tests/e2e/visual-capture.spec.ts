import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Page, TestInfo } from '@playwright/test'
import { test } from './fixtures'

/**
 * Full-page screenshots of every routed page at every viewport, attached to the
 * HTML report (npm run test:e2e:report) for human visual review. Set
 * CAPTURE_DIR to also write them to a folder. Not pixel-diff assertions.
 */
const PUBLIC_PAGES = [
  { path: '/', name: 'start' },
  { path: '/home', name: 'landing' },
  { path: '/marketplace', name: 'marketplace' },
  { path: '/how-it-works', name: 'how-it-works' },
  { path: '/developers', name: 'developers' },
  { path: '/pricing', name: 'pricing' },
  { path: '/docs', name: 'docs' },
  { path: '/about', name: 'about' },
  { path: '/legal/terms', name: 'legal-terms' },
  { path: '/publishers/nobody', name: 'publisher' },
  { path: '/auth/signin', name: 'signin' },
  { path: '/auth/signup', name: 'signup' },
  { path: '/auth/forgot-password', name: 'forgot-password' },
  { path: '/no-such-page', name: 'not-found' },
]

const APP_PAGES = [
  { path: '/app', name: 'app-home' },
  { path: '/app/run', name: 'app-run' },
  { path: '/app/library', name: 'app-library' },
  { path: '/app/runs', name: 'app-runs' },
  { path: '/app/wallet', name: 'app-wallet' },
  { path: '/app/notifications', name: 'app-notifications' },
  { path: '/app/teams', name: 'app-teams' },
  { path: '/app/settings', name: 'app-settings' },
  { path: '/dev', name: 'dev-overview' },
  { path: '/dev/agents', name: 'dev-agents' },
  { path: '/dev/agents/new', name: 'dev-agent-studio' },
  { path: '/dev/versions', name: 'dev-versions' },
  { path: '/dev/workflows', name: 'dev-workflows' },
  { path: '/dev/analytics', name: 'dev-analytics' },
  { path: '/dev/earnings', name: 'dev-earnings' },
  { path: '/dev/customers', name: 'dev-customers' },
  { path: '/dev/integrations', name: 'dev-integrations' },
  { path: '/dev/resources', name: 'dev-resources' },
  { path: '/admin', name: 'admin' },
]

async function capture(page: Page, info: TestInfo, path: string, name: string): Promise<void> {
  test.slow() // scrolling through long pages takes time
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  // Sections animate in when scrolled into view; scroll through the page so the
  // full-page capture shows what a visitor actually sees, then return to the top.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 400))
    }
    window.scrollTo(0, 0)
  })
  // Let entrance animations and counters settle so the capture reflects the resting layout.
  await page.waitForTimeout(2500)
  const file = `${name}-${info.project.name}.png`
  const body = await page.screenshot({ fullPage: true })
  await info.attach(file, { body, contentType: 'image/png' })
  const dir = process.env.CAPTURE_DIR
  if (dir) {
    mkdirSync(dir, { recursive: true })
    await page.screenshot({ fullPage: true, path: join(dir, file) })
  }
}

for (const { path, name } of PUBLIC_PAGES) {
  test(`capture ${name}`, async ({ page }, info) => {
    await capture(page, info, path, name)
  })
}

for (const { path, name } of APP_PAGES) {
  test(`capture ${name}`, async ({ page, signIn }, info) => {
    await signIn()
    await capture(page, info, path, name)
  })
}
