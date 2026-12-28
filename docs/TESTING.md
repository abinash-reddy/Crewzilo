# Testing Guide

## Test suites

| Suite | Command | Needs | Data it touches |
|---|---|---|---|
| Backend (API, RBAC, executions) | `cd backend && npm test` | Docker Postgres + Redis | `agentforge_test`, Redis db 15 |
| AI engine | `cd ai-engine && .venv/Scripts/python -m pytest -q` | nothing external | none |
| Frontend unit | `npm test` | nothing external | none |
| Browser (Playwright) | `npm run test:e2e` | Docker Postgres + Redis, Google Chrome | `agentforge_test`, Redis db 15 |
| Lint | `npx oxlint` | — | — |
| Typecheck / build | `npm run build`, `cd backend && npm run typecheck && npm run build` | — | — |

## Test database isolation

Tests **never** use the development database (`agentforge_db`) or a production database.

- **Separate database.** `TEST_DATABASE_URL` defaults to `.../agentforge_test`. `npm test` runs `pretest`, which runs `npm run test:db:setup`. That step creates the database if it is missing and applies all migrations. It never drops, truncates or seeds, and it is safe to repeat.
- **Explicit test mode.** `backend/tests/setup.ts` is preloaded into every test process. It sets `NODE_ENV=test` and replaces `DATABASE_URL` / `REDIS_URL` with the test URLs, so shell variables can't leak dev credentials into tests.
- **Guard at the configuration layer.** `backend/src/config/env.ts` calls `assertSafeDatabaseTarget` and `assertSafeRedisTarget` from `databaseSafety.ts` before any connection can be made. In a test context (`NODE_ENV=test`, or any child of the Node test runner, detected through `NODE_TEST_CONTEXT`):
  - the database name must end in `_test`;
  - the Redis logical database must not be 0.

  Otherwise the process stops with `UnsafeDatabaseTargetError`. Because the check doesn't depend on the setup file, a mis-launched test (`npx tsx --test tests/x.test.ts`) is refused instead of falling back to `agentforge_db`. This is verified by `tests/test-isolation.test.ts` and was confirmed manually.
- **Validated overrides.** `TEST_DATABASE_URL` / `TEST_REDIS_URL` are validated the same way, so an override can't point at a non-test database.
- **Parallel runs.** Test files run in parallel processes against the same test database. Suites create their own users and records with random run tags, so they don't collide. Do not add tests that truncate shared tables.
- **Fixture identity.** Test users always use the reserved `example.invalid` email domain and names with a run tag. `npm run db:audit` (read-only) classifies records in any database by these rules.

## Browser tests (Playwright)

`npm run test:e2e` starts an isolated stack and never reuses the development servers:

- **Backend** on `http://localhost:4100`, using `agentforge_test` and Redis db 15. It runs `test:db:setup` first.
- **Frontend** (Vite) on `http://localhost:5174`, with `VITE_API_BASE_URL` pointing at that backend.

Projects:

| Project | Viewport |
|---|---|
| `setup` | Registers a fixture user `e2e_<tag>@example.invalid` in the test DB, signs in through the real form, and saves the session to `tests/e2e/.auth/user.json` (git-ignored) |
| `desktop` | 1440×900, Google Chrome |
| `tablet` | 768×1024, touch |
| `mobile` | Pixel 7 profile |

Every test automatically fails on:
- uncaught page errors;
- browser console errors;
- failed API calls (status ≥ 400 or network failure);
- any request to a third-party origin (the app loads nothing from outside its own origin and the API; fonts are self-hosted through `@fontsource-variable` packages).

The single tolerated case is the anonymous `POST /auth/refresh` 401, which is the correct "not signed in" answer. Public-page tests also fail on horizontal overflow; the check scrolls through the whole page first, so sections that render on scroll are included.

`tests/e2e/global-setup.ts` loads the app once before the tests start, so a cold Vite dev server finishes compiling before parallel tests hit it.

The test backend runs with `DB_CONNECT_TIMEOUT_MS=20000` (the default is 3000). When a run starts, four browsers, the first compile and the sign-ups compete for the machine, and opening a database connection can take longer than 3 s; requests then answered 500 with `timeout exceeded when trying to connect` and unrelated tests failed in the first minute.

`app-shell.spec.ts` covers the signed-in shell: grouped navigation and the current-page marker, the "Demo data" label on pages that still show example data, the overview built from real API data, signing out from the account menu, the mobile navigation drawer, and that the public `/developers` page is not the app.

`agent-studio.spec.ts` covers the start of a new agent (blank draft, templates that never overwrite typed text on one click) and the message shown when an unfinished agent is tested.

`landing.spec.ts` covers the landing page's interactive parts: the run illustration (approve, request changes, replay), the business function tabs (click and arrow keys), the live marketplace preview (no prices shown) and the mobile menu.

Reports:
- `npm run test:e2e:report` opens the HTML report.
- Failures keep a screenshot, a trace (`npx playwright show-trace <zip>`) and an error context under `test-results/`.
- `visual-capture.spec.ts` attaches full-page screenshots of key pages at every viewport, for human review. Chrome repeats content past about 16,000 device pixels in a full-page capture, so very tall pages at mobile DPR show duplicated sections in those images; check them with viewport screenshots instead.

Uses the installed Google Chrome (`channel: 'chrome'`); no browser download is needed. Set `PW_CHANNEL=msedge` to use Edge instead.

## Development data

The development database contains seed examples from `infrastructure/database/seeds/dev_seed.sql`, plus anything created by hand. See [DEV_DATA_AUDIT.md](DEV_DATA_AUDIT.md) for the audit of fixtures left over from before isolation, and the approval-gated cleanup plan.
