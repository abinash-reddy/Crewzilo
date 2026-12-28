import { randomBytes } from 'node:crypto'
import type { Page } from '@playwright/test'
import { API_BASE_URL } from './env'
import { expect, expectNoHorizontalOverflow, test, type FixtureAccount } from './fixtures'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
/** Adding a ready-made agent or team is several server writes in a row. */
const SAVE_TIMEOUT = 45_000

/** Signed-in API reads as the fixture account. */
async function api(page: Page, account: FixtureAccount) {
  const login = await page.context().request.post(`${API_BASE_URL}/auth/login`, {
    data: { identifier: account.username, password: account.password },
  })
  expect(login.status(), 'fixture sign-in').toBe(200)
  const headers = { Authorization: `Bearer ${(await login.json()).data.accessToken as string}` }
  return async (path: string) => {
    const res = await page.context().request.get(`${API_BASE_URL}${path}`, { headers })
    expect(res.status(), path).toBe(200)
    return (await res.json()).data
  }
}

test('a ready-made agent is copied into the account once and opens ready to run', async ({ page, signIn }) => {
  test.slow() // several pages, each followed by server writes
  const account = await signIn()
  await page.goto('/app/library')
  await expect(page.getByRole('heading', { level: 1, name: 'Ready-made agents and teams' })).toBeVisible()

  // Filtering narrows the list to one kind of work.
  const panel = page.getByRole('tabpanel', { name: /Agents/ })
  await panel.getByRole('button', { name: 'Finance', exact: true }).click()
  await expect(panel.getByRole('heading', { name: 'Numbers Checker' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Deadline Planner' })).toHaveCount(0)
  await panel.getByRole('button', { name: 'All', exact: true }).click()
  await expectNoHorizontalOverflow(page)

  // "Use" the first time, "Run" once this account has its copy.
  await panel.getByRole('button', { name: /^(Use|Run) Deadline Planner$/ }).click()
  await expect(page).toHaveURL(new RegExp(`/app/run/${UUID}$`), { timeout: SAVE_TIMEOUT })
  const agentId = page.url().split('/').pop() as string

  // Its conversation starters are offered, and choosing one fills in the message.
  const starters = page.getByRole('group', { name: 'Example requests' })
  await starters.getByRole('button', { name: 'How many days until 15 August 2027?' }).click()
  await expect(page.getByLabel('Message')).toHaveValue('How many days until 15 August 2027?')

  const get = await api(page, account)
  const agent = (await get(`/agents/${agentId}`)).agent
  expect(agent.name).toBe('Deadline Planner')
  expect(agent.visibility).toBe('private')
  expect(agent.pricing.tier).toBe('free')
  expect(agent.starterPrompts).toContain('How many days until 15 August 2027?')
  const enabled = ((await get(`/agents/${agentId}/tools`)).tools as { toolKey: string; isEnabled: boolean }[])
    .filter((t) => t.isEnabled)
    .map((t) => t.toolKey)
  expect(enabled).toEqual(['date_time'])
  const versions = (await get(`/agents/${agentId}/versions`)) as unknown[]
  expect(versions.length, 'it has a version to run').toBeGreaterThan(0)

  // Back in the library it is marked as owned, and using it again makes no second copy.
  await page.goto('/app/library')
  const again = page.getByRole('tabpanel', { name: /Agents/ })
  await expect(again.getByRole('button', { name: 'Run Deadline Planner' })).toBeVisible()
  await again.getByRole('button', { name: 'Run Deadline Planner' }).click()
  await expect(page).toHaveURL(new RegExp(`/app/run/${agentId}$`))
  const mine = (await get('/agents?scope=mine&limit=100')) as { name: string }[]
  expect(mine.filter((a) => a.name === 'Deadline Planner')).toHaveLength(1)
})

test('a ready-made team adds its agents and opens in the team builder with a task to try', async ({ page, signIn }) => {
  test.slow() // creates two agents and a team, then reads them back
  const account = await signIn()
  await page.goto('/app/library?tab=teams')
  const panel = page.getByRole('tabpanel', { name: /Agent teams/ })
  const steps = panel.getByRole('list', { name: 'Steps of Web page to social post' })
  await expect(steps.getByText('Page Reader')).toBeVisible()
  await expect(steps.getByText('Post Writer')).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await panel.getByRole('button', { name: 'Use the team Web page to social post' }).click()
  await expect(page).toHaveURL(new RegExp(`/dev/workflows/${UUID}$`), { timeout: SAVE_TIMEOUT })
  const teamId = page.url().split('/').pop() as string
  await expect(page.getByRole('heading', { level: 1, name: 'Edit agent team' })).toBeVisible()
  await expect(page.getByLabel('Team name')).toHaveValue('Web page to social post')
  const flowTab = page.getByRole('tab', { name: /^Flow/ })
  if (await flowTab.isVisible()) await flowTab.click()
  await expect(page.getByLabel('What should the team do?')).toHaveValue('https://example.com')
  await expectNoHorizontalOverflow(page)

  // The saved team is two real agent steps that belong to this account, with the hand-over text.
  const get = await api(page, account)
  const graph = (await get(`/workflows/${teamId}`)).graph as { nodes: { node_key: string; node_type: string; config: { agentId?: string; prompt?: string } }[] }
  const agentSteps = graph.nodes.filter((n) => n.node_type === 'agent')
  expect(agentSteps.map((n) => n.node_key)).toEqual(['step_1', 'step_2'])
  expect(agentSteps[0].config.prompt).toContain('{{input.message}}')
  expect(agentSteps[1].config.prompt).toContain('{{previous.text}}')
  const names: string[] = []
  for (const step of agentSteps) {
    const agent = (await get(`/agents/${step.config.agentId}`)).agent
    expect(agent.permissions.canEdit, 'the step runs this account\'s own copy').toBe(true)
    names.push(agent.name)
  }
  expect(names).toEqual(['Page Reader', 'Post Writer'])
})

test('the studio saves real tools, reference notes and starters', async ({ page, signIn }) => {
  test.slow() // walks three studio steps, saves and reloads
  const account = await signIn()
  const name = `Shop helper ${randomBytes(3).toString('hex')}`
  await page.goto('/app/library')
  await page.getByRole('button', { name: 'Customise Support Replies in the studio' }).click()
  await expect(page).toHaveURL(/\/dev\/agents\/new$/)
  await page.getByLabel(/Agent Name/).fill(name)
  await page.getByRole('button', { name: 'Next: Agent Setup' }).click()

  await page.getByLabel('Things it should know').fill('We are open 9 to 5 on weekdays.')
  const starters = page.getByRole('group', { name: 'Conversation starters' })
  await starters.getByLabel('Starter 1', { exact: true }).fill('When are you open?')
  await starters.getByRole('button', { name: 'Add a starter' }).click()
  await starters.getByLabel('Starter 2', { exact: true }).fill('Do you deliver?')
  await page.getByRole('button', { name: 'Next: Tools' }).click()

  // Only tools the engine has are offered; the invented ones are gone.
  for (const tool of ['Calculator', 'Date and time', 'Text counter', 'Unit converter', 'Web page reader', 'Web search', 'Public API call']) {
    await expect(page.getByRole('switch', { name: `${tool} tool` })).toBeVisible()
  }
  await expect(page.getByText('Code Execution')).toHaveCount(0)
  const dateTool = page.getByRole('switch', { name: 'Date and time tool' })
  await dateTool.click()
  await expect(dateTool).toHaveAttribute('aria-checked', 'true')
  await expectNoHorizontalOverflow(page)

  await page.getByRole('button', { name: 'Save Draft' }).click()
  await expect(page).toHaveURL(new RegExp(`/dev/agents/${UUID}$`), { timeout: SAVE_TIMEOUT })
  const agentId = page.url().split('/').pop() as string

  const get = await api(page, account)
  const agent = (await get(`/agents/${agentId}`)).agent
  expect(agent.name).toBe(name)
  expect(agent.config.knowledge).toBe('We are open 9 to 5 on weekdays.')
  expect(agent.starterPrompts).toEqual(['When are you open?', 'Do you deliver?'])
  expect(agent.config.personality).toBe('Friendly Mentor')
  const enabled = ((await get(`/agents/${agentId}/tools`)).tools as { toolKey: string; isEnabled: boolean }[])
    .filter((t) => t.isEnabled)
    .map((t) => t.toolKey)
  expect(enabled).toEqual(['date_time'])

  // Reopened from the server, the studio shows what was saved.
  await page.reload()
  await expect(page.getByLabel(/Agent Name/)).toHaveValue(name)
  await page.getByRole('button', { name: 'Next: Agent Setup' }).click()
  await expect(page.getByLabel('Things it should know')).toHaveValue('We are open 9 to 5 on weekdays.')
  await expect(page.getByLabel('Starter 2', { exact: true })).toHaveValue('Do you deliver?')
})
