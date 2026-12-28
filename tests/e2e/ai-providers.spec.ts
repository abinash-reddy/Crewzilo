import { expect, expectNoHorizontalOverflow, test } from './fixtures'

/**
 * Step 7: AI Providers tab (API & Integrations). E2E runs without an engine, so
 * provider status is "unknown"; saving a key still works and is checked later.
 */

const FAKE_KEY = `sk-ant-e2e-${Date.now()}-NOTAREALKEY9876`

test('AI Providers: shows all providers, saves a key masked, never displays it', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/dev/integrations')
  await page.getByRole('tab', { name: 'AI Providers' }).click()
  await expect(page.getByRole('heading', { name: 'AI provider keys' })).toBeVisible()
  for (const name of ['OpenAI', 'Anthropic', 'Gemini', 'NVIDIA']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByText('The execution engine is unreachable')).toBeVisible()

  const card = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Anthropic', exact: true }) })
  await card.getByRole('button', { name: 'Add key' }).click()
  const input = card.getByLabel('API key')
  await expect(input).toHaveAttribute('type', 'password')
  await input.fill(FAKE_KEY)
  await card.getByRole('button', { name: 'Save and check' }).click()

  await expect(card.getByText('…9876')).toBeVisible()
  await expect(card.getByText('Not checked', { exact: true })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Replace key' })).toBeVisible()
  expect(await page.content()).not.toContain(FAKE_KEY)
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(stored).not.toContain(FAKE_KEY)

  await card.getByRole('button', { name: 'Remove' }).click()
  await card.getByRole('button', { name: 'Remove', exact: true }).last().click()
  await expect(card.getByRole('button', { name: 'Add key' })).toBeVisible()
})

for (const width of [375, 768, 1440]) {
  test(`AI Providers tab fits ${width}px`, async ({ page, signIn }) => {
    await page.setViewportSize({ width, height: 900 })
    await signIn()
    await page.goto('/dev/integrations')
    await page.getByRole('tab', { name: 'AI Providers' }).click()
    await expect(page.getByRole('heading', { name: 'AI provider keys' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })
}
