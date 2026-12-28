import { expect, expectNoHorizontalOverflow, test } from './fixtures'

/**
 * Phase 0.5 smoke coverage: public pages render against the real (isolated)
 * backend at desktop, tablet and mobile widths without console errors, failed
 * API calls or horizontal overflow; protected pages require sign-in.
 */

const PUBLIC_PAGES = [
  { path: '/', name: 'start' },
  { path: '/home', name: 'landing' },
  { path: '/marketplace', name: 'marketplace' },
  { path: '/how-it-works', name: 'how it works' },
  { path: '/developers', name: 'developer portal' },
  { path: '/pricing', name: 'pricing' },
  { path: '/docs', name: 'docs' },
  { path: '/about', name: 'about' },
  { path: '/auth/signin', name: 'sign in' },
  { path: '/auth/signup', name: 'registration' },
  { path: '/legal/privacy', name: 'privacy' },
  { path: '/legal/terms', name: 'terms' },
  { path: '/legal/refunds', name: 'refunds' },
  { path: '/no-such-page', name: 'not found' },
]

for (const { path, name } of PUBLIC_PAGES) {
  test(`${name} page renders without errors or overflow`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.ok()).toBe(true)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('body')).not.toBeEmpty()
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })
}

test('marketplace lists published agents from the API or shows the empty state', async ({ page }) => {
  const listing = page.waitForResponse(
    (r) => r.url().includes('/api/v1/marketplace/agents') && r.request().method() === 'GET'
  )
  await page.goto('/marketplace')
  const res = await listing
  expect(res.status()).toBe(200)
  const body = (await res.json()) as { data: unknown[] }
  expect(Array.isArray(body.data)).toBe(true)
  const count = body.data.length

  if (count === 0) {
    await expect(page.getByText('No agents have been published yet')).toBeVisible()
  } else {
    await expect(page.getByText('No agents have been published yet')).toHaveCount(0)
  }
})

test('protected app pages redirect anonymous visitors to sign in', async ({ page }) => {
  await page.goto('/dev')
  await expect(page).toHaveURL(/\/auth\/signin$/)
})
