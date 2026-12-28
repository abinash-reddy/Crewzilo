import { expect, expectNoHorizontalOverflow, test } from './fixtures'

/**
 * Signed-in smoke coverage. Each test gets its own fresh session (see signIn in
 * fixtures.ts); pages call the real backend APIs against the test database.
 */

const APP_PAGES = [
  { path: '/app', name: 'home' },
  { path: '/dev', name: 'developer overview' },
  { path: '/dev/agents', name: 'my agents' },
  { path: '/dev/versions', name: 'versions' },
  { path: '/app/advisor', name: 'advisor' },
  { path: '/app/run', name: 'playground' },
  { path: '/app/runs', name: 'execution monitoring' },
  { path: '/app/teams', name: 'team management' },
  { path: '/app/settings', name: 'settings' },
]

for (const { path, name } of APP_PAGES) {
  test(`${name} loads for a signed-in user`, async ({ page, signIn }) => {
    await signIn()
    await page.goto(path)
    // The session is restored from the refresh cookie, not redirected to sign in.
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`))
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })
}
