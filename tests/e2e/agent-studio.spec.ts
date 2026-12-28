import { expect, test } from './fixtures'

test('a new agent starts blank, and a template never overwrites typed text on one click', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/dev/agents/new')
  const name = page.getByPlaceholder('e.g. Invoice Checker')
  await expect(name).toHaveValue('')

  const templates = page.getByRole('group', { name: 'Start from a template' })
  await templates.getByRole('button', { name: /Code helper/ }).click()
  await expect(name).toHaveValue('Code Helper')

  await name.fill('My own agent')
  await templates.getByRole('button', { name: /Research brief/ }).click()
  await expect(name).toHaveValue('My own agent')
  await templates.getByRole('button', { name: /Research brief/ }).click()
  await expect(name).toHaveValue('Research Brief')
})

test('testing an empty agent explains what is missing instead of faking an answer', async ({ page, signIn }) => {
  await signIn()
  await page.goto('/dev/agents/new')
  await page.getByRole('button', { name: 'Test agent' }).click()
  await page.getByLabel('Test task').fill('Hello')
  await page.getByRole('button', { name: 'Run test' }).click()
  await expect(page.getByText('Agent Name must be at least 2 characters.')).toBeVisible()
})
