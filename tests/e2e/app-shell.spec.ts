import { API_BASE_URL } from './env'
import { expect, registerFixtureAccount, test } from './fixtures'

/**
 * The signed-in app shell: grouped navigation, honest "demo data" labelling,
 * the overview built from real API data, the account menu and the mobile drawer.
 */

test('sidebar navigation keeps the shell and marks the current page', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the fixed sidebar shows from the lg breakpoint')
  // The Developer group is hidden from Viewers; creating a team makes this user an Owner.
  const owner = await registerFixtureAccount()
  const api = page.context().request
  const login = await api.post(`${API_BASE_URL}/auth/login`, { data: { identifier: owner.username, password: owner.password } })
  const { data } = (await login.json()) as { data: { accessToken: string } }
  const team = await api.post(`${API_BASE_URL}/teams`, {
    data: { name: `Team ${owner.username}` },
    headers: { Authorization: `Bearer ${data.accessToken}` },
  })
  expect(team.status()).toBe(201)
  await page.goto('/dev')
  const nav = page.getByRole('navigation', { name: 'App' })
  await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')

  await nav.getByRole('link', { name: 'My agents', exact: true }).click()
  await expect(page).toHaveURL(/\/dev\/agents$/)
  await expect(nav.getByRole('link', { name: 'My agents', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('My agents')
  // Live page: no demo label in the top bar.
  await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0)

  await nav.getByRole('link', { name: /Earnings/ }).click()
  await expect(page).toHaveURL(/\/dev\/earnings$/)
  await expect(page.getByText('Demo data', { exact: true })).toBeVisible()
})

test('overview shows real counts and the setup checklist for a new account', async ({ page, signIn }) => {
  await signIn()
  const summary = page.waitForResponse((r) => r.url().includes('/api/v1/executions/summary'))
  await page.goto('/dev')
  expect((await summary).status()).toBe(200)

  await expect(page.getByRole('heading', { level: 1, name: /Welcome back/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Get set up' })).toBeVisible()
  await expect(page.getByText('No agents yet')).toBeVisible()
  await expect(page.getByText('No runs yet')).toBeVisible()
})

test('account menu signs out and returns to sign in', async ({ page, signIn }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the account menu sits in the desktop sidebar')
  await signIn()
  await page.goto('/dev')
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/auth\/signin$/)
  await page.goto('/dev')
  await expect(page).toHaveURL(/\/auth\/signin$/)
})

test('mobile navigation drawer opens, navigates and closes', async ({ page, signIn }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'the drawer replaces the sidebar below the lg breakpoint')
  await signIn()
  await page.goto('/dev')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  const drawer = page.getByRole('dialog', { name: 'Navigation' })
  await expect(drawer).toBeVisible()
  await drawer.getByRole('link', { name: 'Runs & logs' }).click()
  await expect(page).toHaveURL(/\/app\/runs$/)
  await expect(drawer).toHaveCount(0)
})

test('public developers page is a marketing page, not the app', async ({ page }) => {
  await page.goto('/developers')
  await expect(page.getByRole('heading', { level: 1, name: 'Build agents people can rely on' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'App' })).toHaveCount(0)
})
