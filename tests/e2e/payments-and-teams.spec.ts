import { randomBytes } from 'node:crypto'
import type { Page } from '@playwright/test'
import { API_BASE_URL } from './env'
import { expect, expectNoHorizontalOverflow, test, type FixtureAccount } from './fixtures'

/** Signed-in API calls as the fixture account, with this browser context's session. */
async function api(page: Page, account: FixtureAccount) {
  const login = await page.context().request.post(`${API_BASE_URL}/auth/login`, {
    data: { identifier: account.username, password: account.password },
  })
  expect(login.status(), 'fixture sign-in').toBe(200)
  const token = (await login.json()).data.accessToken as string
  const headers = { Authorization: `Bearer ${token}` }
  return {
    get: (path: string) => page.context().request.get(`${API_BASE_URL}${path}`, { headers }),
    post: (path: string, data: unknown) => page.context().request.post(`${API_BASE_URL}${path}`, { headers, data }),
  }
}

/** On narrow screens the builder shows one panel at a time. */
async function openPanel(page: Page, name: RegExp) {
  const tab = page.getByRole('tab', { name })
  if (await tab.isVisible()) await tab.click()
}

test('any account can add credits, and Home shows the balance', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/app/wallet')
  const card = page.getByRole('region', { name: 'Add credits' })
  await expect(card.getByText('Sandbox test credits')).toBeVisible()
  await card.getByRole('button', { name: '₹500', exact: true }).click()
  // A top-up makes the page reload the balance. That must finish before leaving
  // the page, or the browser cancels the request mid-flight.
  let toppedUp = false
  page.on('response', (res) => {
    if (res.url().endsWith('/wallet/test-topup')) toppedUp = true
  })
  const balanceReloaded = page.waitForResponse(
    (res) => toppedUp && res.request().method() === 'GET' && res.url().endsWith('/wallet/balance'),
  )
  await card.getByRole('button', { name: 'Add test credits' }).click()
  await expect(card.getByText('₹500.00 added to your credits.')).toBeVisible()
  await balanceReloaded

  await page.goto('/app')
  const credits = page.getByRole('link', { name: /Credits/ })
  await expect(credits).toContainText(/₹\d+\.\d{2}/)
  await expect(credits).not.toContainText('Only team Owners')
  await expectNoHorizontalOverflow(page)
})

test('an agent team is built, run on the server and reopened', async ({ page, signIn }) => {
  await signIn()
  const name = `Sum ${randomBytes(3).toString('hex')}`
  await page.goto('/dev/workflows')
  await expect(page.getByRole('heading', { level: 1, name: 'Build an agent team' })).toBeVisible()

  await page.getByLabel('Team name').fill(name)
  await page.getByLabel('What should the team do?').fill('Add the numbers')
  await page.getByRole('button', { name: 'Calculator' }).click()
  await page.getByLabel('Calculation').fill('(2 + 3) * 4')
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await page.getByLabel('Text to write').fill('Total is {{previous.text}}')

  await openPanel(page, /^Run$/)
  await expect(page.getByText('No step in this team charges you.')).toBeVisible()
  await page.getByRole('button', { name: 'Save and run' }).click()

  // Every step ran on the server: the calculator's 20 reached the text step.
  await openPanel(page, /^Flow/)
  await expect(page.getByRole('region', { name: 'Team result' })).toContainText('Total is 20')
  await expect(page).toHaveURL(/\/dev\/workflows\/[0-9a-f-]{36}$/)
  await openPanel(page, /^Run$/)
  await expect(page.getByText('Finished', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your teams' })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Edit agent team' })).toBeVisible()
  await expect(page.getByLabel('Team name')).toHaveValue(name)
  await expect(page.getByLabel('Calculation')).toHaveValue('(2 + 3) * 4')
  await expect(page.getByLabel('Text to write')).toHaveValue('Total is {{previous.text}}')
})

test('an existing agent can be chosen as a step of a team', async ({ page, signIn }) => {
  const client = await api(page, await signIn())
  const categories = await (await client.get('/agents/categories')).json()
  const agentName = `Helper ${randomBytes(3).toString('hex')}`
  const created = await client.post('/agents', {
    name: agentName,
    shortDescription: 'Summarises notes for the team test',
    fullDescription: 'Browser test agent.',
    categoryId: categories.data.categories[0].id,
    tags: ['Testing'],
    visibility: 'private',
    config: { modelProvider: 'Gemini', modelVariant: 'Gemini 2.5 Flash', systemInstructions: 'Summarise.' },
    pricing: { tier: 'free' },
  })
  expect(created.status(), 'agent created').toBe(201)
  const agentId = (await created.json()).data.agent.id as string

  // Arriving from the agent's own page starts a team with it.
  await page.goto(`/dev/workflows?agent=${agentId}`)
  await expect(page.getByRole('heading', { level: 3, name: agentName })).toBeVisible()
  await expect(page.getByRole('combobox', { name: /^Agent/ })).toHaveValue(agentId)

  // The same agent is offered in the list, marked as the person's own.
  await openPanel(page, /^Agents$/)
  const offer = page.getByRole('button', { name: `Add ${agentName} to the team` })
  await expect(offer).toContainText('Yours · free to run')
  await offer.click()
  await openPanel(page, /^Flow/)
  await expect(page.getByRole('heading', { level: 3, name: agentName })).toHaveCount(2)
  await page.getByRole('button', { name: 'Remove step 2' }).click()
  await expect(page.getByRole('heading', { level: 3, name: agentName })).toHaveCount(1)
})

test('the agent studio shows how the agent runs and leads to the team builder', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/dev/agents/new')
  await page.getByPlaceholder('e.g. Invoice Checker').fill('Ledger Bot')
  const tab = page.getByRole('button', { name: 'How it runs' })
  if (await tab.isVisible()) await tab.click()
  await expect(page.getByRole('heading', { name: 'How Ledger Bot runs' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Free to run' })).toBeVisible()

  await page.getByRole('navigation', { name: 'What to build' }).getByRole('link', { name: /Agent team/ }).click()
  await expect(page).toHaveURL(/\/dev\/workflows$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Build an agent team' })).toBeVisible()
})
