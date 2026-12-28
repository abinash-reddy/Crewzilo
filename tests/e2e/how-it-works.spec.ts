import { expect, test } from './fixtures'

/**
 * The "How it works" page (run journey, agent loop, LangGraph comparison) and
 * the payment side screen, which reads its network and fee from the API.
 */

test('run journey steps can be selected and describe the real pipeline', async ({ page }) => {
  await page.goto('/how-it-works')
  await expect(page.getByRole('heading', { level: 1, name: 'From a request to a receipt.' })).toBeVisible()

  const controls = page.getByRole('group', { name: 'Run journey demo controls' })
  await controls.scrollIntoViewIfNeeded()
  await controls.getByRole('button', { name: 'Claim', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'A worker claims it' })).toBeVisible()
  await expect(page.getByText('backend/src/worker.ts')).toBeVisible()

  await controls.getByRole('button', { name: 'Result', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'You watch it finish' })).toBeVisible()
})

test('agent loop walks from the tool call back to the model', async ({ page }) => {
  await page.goto('/how-it-works')
  const controls = page.getByRole('group', { name: 'Agent loop demo controls' })
  await controls.scrollIntoViewIfNeeded()

  await controls.getByRole('button', { name: 'Tool', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tool: calculator' })).toBeVisible()
  await expect(page.getByText('7650', { exact: true })).toBeVisible()

  await controls.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('empty until the run is validated')).toBeVisible()
})

test('the page says plainly that LangChain and LangGraph are not used', async ({ page }) => {
  await page.goto('/how-it-works')
  await expect(page.getByText(/This project uses neither library/)).toBeVisible()
  await expect(page.getByText(/each agent step is a real run/).first()).toBeAttached()
})

test('payment screen shows the server fee and splits a price exactly', async ({ page }) => {
  const configResponse = page.waitForResponse((r) => r.url().endsWith('/api/v1/config/public'))
  await page.goto('/how-it-works')
  await page.getByRole('button', { name: 'Open the payment flow' }).click()

  const dialog = page.getByRole('dialog', { name: 'How a paid run settles' })
  await expect(dialog).toBeVisible()
  const res = await configResponse
  expect(res.status()).toBe(200)
  const config = ((await res.json()) as { data: { platformFeeBps: number; platformFeePercent: number; networkLabel: string } }).data
  await expect(dialog.getByText(config.networkLabel)).toBeVisible()

  // 2.5 ADA = 2,500,000 lovelace; the fee is floored, the developer gets the rest.
  await dialog.getByLabel('Price per run').selectOption('custom')
  await dialog.getByLabel('Amount in ADA').fill('2.5')
  const fee = Math.floor((2_500_000 * config.platformFeeBps) / 10_000)
  await expect(dialog.getByText('2,500,000 lovelace', { exact: true })).toBeVisible()
  await expect(dialog.getByText(`Platform fee (${config.platformFeePercent}%)`)).toBeVisible()
  await expect(dialog.getByText(`${fee.toLocaleString('en-US')} lovelace`, { exact: true })).toBeVisible()
  await expect(dialog.getByText(`${(2_500_000 - fee).toLocaleString('en-US')} lovelace`, { exact: true })).toBeVisible()

  // Below the on-chain minimum the screen says so instead of pretending.
  await dialog.getByLabel('Amount in ADA').fill('0.5')
  await expect(dialog.getByText(/On-chain payments start at 1 ADA/)).toBeVisible()
  await dialog.getByLabel('Amount in ADA').fill('abc')
  await expect(dialog.getByRole('alert')).toContainText('Enter a positive number')

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('payment screen opens from the app header', async ({ page, signIn }) => {
  await signIn()
  // Settings is open to every role and makes no wallet call.
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Payment flow' }).click()
  const dialog = page.getByRole('dialog', { name: 'How a paid run settles' })
  await expect(dialog.getByRole('heading', { name: 'One run, five steps' })).toBeVisible()
  await dialog.getByRole('button', { name: /The API settles/ }).click()
  await expect(dialog.getByText('POST /c402/settle')).toBeVisible()
  await dialog.getByRole('button', { name: 'Close payment flow' }).click()
  await expect(dialog).toHaveCount(0)
})
