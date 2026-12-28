import { randomBytes } from 'node:crypto'
import { test as base, expect, request as playwrightRequest, type Page } from '@playwright/test'
import { API_BASE_URL } from './env'

/**
 * Collects browser console errors, uncaught page errors and failed API calls
 * for every test, and fails the test if any unexpected one occurred.
 *
 * The only tolerated case: an anonymous visitor's session bootstrap
 * (POST /auth/refresh) answering 401, which is the correct "not signed in" result.
 */
export interface PageProblems {
  consoleErrors: string[]
  pageErrors: string[]
  failedApi: string[]
  thirdPartyRequests: string[]
}

const EXPECTED_ANON_401 = /\/api\/v1\/auth\/refresh$/

/**
 * The app must not contact third-party hosts (fonts are self-hosted; no CDNs or
 * trackers). Any request leaving localhost is recorded as a problem and aborted.
 */
function isFirstParty(url: string): boolean {
  if (url.startsWith('data:') || url.startsWith('blob:')) return true
  try {
    const host = new URL(url).hostname
    return host === 'localhost' || host === '127.0.0.1'
  } catch {
    return false
  }
}

async function blockThirdParty(page: Page, problems: PageProblems): Promise<void> {
  await page.route(
    (url) => !isFirstParty(url.toString()),
    (route) => {
      problems.thirdPartyRequests.push(route.request().url())
      return route.abort('blockedbyclient')
    }
  )
}

function track(page: Page): PageProblems {
  const problems: PageProblems = { consoleErrors: [], pageErrors: [], failedApi: [], thirdPartyRequests: [] }
  const expected401Urls = new Set<string>()

  page.on('response', (res) => {
    const url = res.url()
    if (!url.includes('/api/v1/')) return
    if (res.status() === 401 && EXPECTED_ANON_401.test(new URL(url).pathname)) {
      expected401Urls.add(url)
      return
    }
    if (res.status() >= 400) problems.failedApi.push(`${res.request().method()} ${url} -> ${res.status()}`)
  })
  page.on('requestfailed', (req) => {
    if (req.url().includes('/api/v1/')) problems.failedApi.push(`${req.method()} ${req.url()} -> ${req.failure()?.errorText}`)
  })
  page.on('pageerror', (err) => problems.pageErrors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const loc = msg.location().url
    if (loc && !isFirstParty(loc)) return // reported via thirdPartyRequests instead
    // Chrome logs every non-2xx fetch as a console error; ignore only the expected anonymous refresh.
    if (/status of 401/.test(msg.text()) && (expected401Urls.has(loc) || EXPECTED_ANON_401.test(loc))) return
    problems.consoleErrors.push(loc ? `${msg.text()} [${loc}]` : msg.text())
  })
  return problems
}

/** A fixture account in the isolated test database (never real data). */
export interface FixtureAccount {
  username: string
  email: string
  password: string
}

/** Registers a fixture user through the API. Identity: `e2e_<tag>@example.invalid`. */
export async function registerFixtureAccount(
  requestFactory: typeof playwrightRequest = playwrightRequest
): Promise<FixtureAccount> {
  const tag = randomBytes(5).toString('hex')
  const username = `e2e_${tag}`
  const account = { username, email: `${username}@example.invalid`, password: `E2e-${randomBytes(9).toString('base64url')}9a` }
  const api = await requestFactory.newContext()
  try {
    const res = await api.post(`${API_BASE_URL}/auth/register`, {
      data: { fullName: `E2E Fixture ${tag}`, ...account, passwordConfirmation: account.password },
    })
    if (res.status() !== 201) throw new Error(`fixture registration failed: ${res.status()} ${await res.text()}`)
  } finally {
    await api.dispose()
  }
  return account
}

interface TestFixtures {
  problems: PageProblems
  /** Signs the page's browser context in with a fresh session (own refresh token). */
  signIn: () => Promise<FixtureAccount>
}

interface WorkerFixtures {
  /** One fixture account per parallel worker. */
  account: FixtureAccount
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  account: [
    async ({ playwright }, provide) => {
      await provide(await registerFixtureAccount(playwright.request))
    },
    { scope: 'worker' },
  ],
  signIn: async ({ page, account }, provide) => {
    await provide(async () => {
      // Logging in through the context's request client stores the refresh and CSRF
      // cookies in this browser context only, so parallel tests never share (and
      // race on) a single rotating refresh token.
      const res = await page.context().request.post(`${API_BASE_URL}/auth/login`, {
        data: { identifier: account.username, password: account.password },
      })
      expect(res.status(), 'fixture sign-in').toBe(200)
      return account
    })
  },
  problems: [
    async ({ page }, provide) => {
      const problems = track(page)
      await blockThirdParty(page, problems)
      await provide(problems)
      expect.soft(problems.pageErrors, 'uncaught page errors').toEqual([])
      expect.soft(problems.consoleErrors, 'console errors').toEqual([])
      expect.soft(problems.failedApi, 'failed API calls').toEqual([])
      expect.soft(problems.thirdPartyRequests, 'requests to third-party hosts').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Asserts the page does not scroll horizontally (layout overflow). */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  // Scroll through the page first: sections that render or animate in only
  // when they enter the viewport can widen the document once they appear.
  await page.evaluate(async () => {
    const step = Math.max(200, window.innerHeight - 100)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
  })
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement
    return doc.scrollWidth - doc.clientWidth
  })
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(1)
}
