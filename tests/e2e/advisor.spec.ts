import { expect, expectNoHorizontalOverflow, test } from './fixtures'

/** The start page, the advisor and the run screen with an agent already chosen. */

test('the start page opens the landing page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Crewzilo' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: /^Enter/ }).click()
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('a described business gets agents with prices and a task that carries over', async ({ page, signIn }) => {
  await signIn()
  const agent = {
    id: '11111111-1111-4111-8111-111111111111', slug: 'demo', name: 'Demo Checker', shortDescription: 'Checks things',
    category: 'Finance', priceAda: 2, tools: ['Calculator'],
  }
  // The model is not reachable in this stack, so its answer is supplied here.
  await page.route('**/api/v1/advisor/suggest', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          source: 'ai', summary: 'A bakery that needs its invoices checked.', aiUnavailable: null, customAgent: null,
          suggestions: [{ agent, reason: 'It checks your supplier invoices.', firstTask: 'Check 10 bags at 40.', isExample: false }],
        },
      },
    })
  )
  await page.goto('/app/advisor')
  await page.getByRole('button', { name: 'Find my agents' }).click()
  await expect(page.getByRole('alert')).toContainText('at least one sentence')
  await page.getByRole('button', { name: 'Bakery' }).click()
  await page.getByRole('button', { name: 'Find my agents' }).click()
  await expect(page.getByRole('heading', { name: 'One agent for you' })).toBeFocused()
  await expect(page.getByText('It checks your supplier invoices.')).toBeVisible()
  await expect(page.getByLabel('First task for your business')).toHaveValue('Check 10 bags at 40.')

  await page.getByLabel('Runs of Demo Checker in a month').fill('10')
  await expect(page.getByText('20 ADA', { exact: true })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  // The list survives a visit elsewhere in the same tab.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'One agent for you' })).toBeVisible()
})

test('without a model the advisor says it matched words', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/app/advisor')
  await page.getByLabel('Your business').fill('We sell cakes, answer customers all day and send invoices to cafes every week.')
  await page.getByRole('button', { name: 'Find my agents' }).click()
  await expect(page.getByText('matched by the words in your description').or(page.getByRole('heading', { name: 'No agent matched that description' }))).toBeVisible({ timeout: 20_000 })
})

test('Run agent opens with an agent already chosen', async ({ page, signIn }) => {
  await signIn()
  const listed = page.waitForResponse((r) => r.url().includes('/api/v1/marketplace/agents') && r.request().method() === 'GET')
  await page.goto('/app/run')
  const { data } = (await (await listed).json()) as { data: unknown[] }
  test.skip(data.length === 0, 'no published agents in this database')
  const group = page.getByRole('group', { name: 'Agents you can run' })
  await expect(group.locator('button[aria-pressed="true"]')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: /^How .+ works$/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})
