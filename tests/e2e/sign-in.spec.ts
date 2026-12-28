import { expect, registerFixtureAccount, test } from './fixtures'

/**
 * Real sign-in journey through the form, with a fresh fixture account in the
 * isolated test database. Other signed-in specs use the faster API sign-in.
 */
test('a registered user can sign in through the form and reach the app', async ({ page }) => {
  const account = await registerFixtureAccount()

  await page.goto('/auth/signin')
  await page.getByLabel('Email or username').fill(account.username)
  await page.locator('input[type="password"]').fill(account.password)
  // The page header has its own "Sign In" button; submit the form itself.
  await page.locator('form button[type="submit"]').click()

  await expect(page).toHaveURL(/\/app$/)
})

test('wrong credentials show an error and stay on the sign-in page', async ({ page, problems }) => {
  await page.goto('/auth/signin')
  await page.getByLabel('Email or username').fill('e2e_nobody_000000')
  await page.locator('input[type="password"]').fill('Wrong-Password-1')

  const login = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/login'))
  await page.locator('form button[type="submit"]').click()
  expect((await login).status()).toBe(401)

  await expect(page).toHaveURL(/\/auth\/signin$/)
  // The 401 is the expected outcome of this test, not a defect.
  problems.failedApi.splice(0)
  problems.consoleErrors = problems.consoleErrors.filter((e) => !/status of 401/.test(e))
})
