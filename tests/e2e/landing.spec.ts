import { expect, test } from './fixtures'

/** Landing page behaviour: finished work, the live marketplace preview and the mobile menu. */

test('marketplace preview reflects the live API, with its prices', async ({ page }) => {
  const listing = page.waitForResponse(
    (r) => r.url().includes('/api/v1/marketplace/agents') && r.request().method() === 'GET'
  )
  await page.goto('/home')
  const res = await listing
  expect(res.status()).toBe(200)
  const body = (await res.json()) as { data: { name: string; pricing: { tier: string } }[] }
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'Agents in the marketplace' }) })
  if (body.data.length === 0) {
    await expect(section.getByText('No agents are published yet.')).toBeVisible()
  } else {
    const card = section.getByRole('listitem').first()
    await expect(card.getByRole('link', { name: `Run ${body.data[0].name}` })).toBeVisible()
    await expect(card.getByText(body.data[0].pricing.tier === 'free' ? 'Free' : /ADA per run|price not set|Custom pricing/).first()).toBeVisible()
  }
})

test('finished work can be chosen by click and with the arrow keys', async ({ page }) => {
  await page.goto('/home')
  const tabs = page.getByRole('tablist', { name: 'Finished work' })
  const panel = page.getByRole('tabpanel')
  await tabs.getByRole('tab', { name: /SplitBill/ }).click()
  await expect(panel.getByText('The shares add up to the bill total of ₹3,780.00.')).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(tabs.getByRole('tab').first()).toBeFocused()
  await expect(panel.getByRole('heading', { name: 'What a shop should reorder, and by when' })).toBeVisible()
})

test('mobile menu opens, lists navigation and closes on Escape', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'the menu button only shows below the lg breakpoint')
  await page.goto('/home')
  const toggle = page.getByRole('button', { name: 'Open menu' })
  await toggle.click()
  await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Agents' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('navigation', { name: 'Mobile' })).toHaveCount(0)
})
