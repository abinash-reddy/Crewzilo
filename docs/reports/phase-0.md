# Phase 0 Report — Audit and Truth Check

## What was built
- Exported the Master Spec from the provided PDF into `docs/AGENTFORGE_SPEC.md`.
- Exported the Design System tokens into `docs/design/tokens.md` and Landing Page blueprint into `docs/design/landing.md`.
- Completed a full repo-wide audit of all frontend pages, backend API modules, AI engine tests, mock/demo/random/timeout hits, `.env.example` completeness, and secret scans, recorded in `docs/STATUS.md`.
- Added root `npm run typecheck` and `npm run check` (`scripts/check.mjs`) covering lint, typecheck, and unit tests for Web, API, and AI Engine.
- Applied one trivial test-runner fix in root `package.json` (`--test-concurrency=1` for `tests/frontend/*.test.mjs`) to eliminate a Windows `EPERM` file-lock race on `node_modules/.vite/deps/_metadata.json`.

## Files changed
- `docs/AGENTFORGE_SPEC.md` (created)
- `docs/design/tokens.md` (created)
- `docs/design/landing.md` (created)
- `docs/STATUS.md` (created)
- `docs/reports/phase-0.md` (created)
- `scripts/check.mjs` (created)
- `package.json` (updated `test`, added `typecheck` and `check`)

## Migrations added
- None (Phase 0 is audit-only; migrations `0001`–`0015` already exist).

## Endpoints added or changed
- None.

## Tests run with exact counts and commands
- `npm run lint` (`oxlint`): **PASS** — 0 errors, 22 warnings across 604 files.
- `npx tsc --noEmit`: **PASS** — 0 errors.
- `node --test "tests/frontend/*.test.mjs"` (before fix): **FAIL** — 46 passed, 10 failed (`stores.test.mjs` `EPERM` unlink on `node_modules/.vite/deps/_metadata.json`).
- `node --test --test-concurrency=1 "tests/frontend/*.test.mjs"` (after fix): **PASS** — 55 passed, 0 failed.
- `npm --prefix backend run typecheck`: **PASS** — 0 errors.
- `npm --prefix backend test`: **FAIL** — 66 passed, 1 failed (`executions.test.ts:441`: `routing.fallback` expected `null`, got `{ provider: 'gemini', model: 'gemini-2.5-flash' }`).
- `npm run check`: ran Web lint (0 errors, 22 warnings), Web typecheck (0 errors), Web unit tests (55/55 pass), API typecheck (0 errors), API tests (66/67 pass, 1 fail). Engine tests (`61/61` pass) ran separately via `pytest -v`.
- `ai-engine\.venv\Scripts\python.exe -m pytest -v`: **PASS** — 61 passed, 0 failed, 1 warning.

## What was verified manually and how
- Verified `blockfrost` search across `src/`, `backend/src/`, and `ai-engine/app/`: 0 hits.
- Verified secret regex scan across `src/`, `backend/src/`, and `ai-engine/app/`: 0 real secrets committed (only redaction regexes in `agents.sanitize.ts` and `security.py`).
- Inspected `src/App.tsx` and `backend/src/routes/v1/index.ts` to classify every route and API module in `docs/STATUS.md`.

## What is still mocked or missing
- Pages 1, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 22, and parts of 2, 3, 4, 5, 6, 7, 14, 20, 21, 23, 24 still use mock/hardcoded data or localStorage fallbacks.
- Missing Section 3 routes: `/app`, `/publishers/:handle`, `/admin`, `/legal/refunds`, `/legal/developer-agreement`, `/legal/acceptable-use`.
- 13 scaffold `/api/v1/*` modules still use `moduleFactory.ts` (8 without `requireAuth`).
- `.env.example` does not yet list all Section 20 variables.

## Known risks
- 1 failing backend test (`executions.test.ts:441`) where `ModelRouter` supplies `{ provider: 'gemini', model: 'gemini-2.5-flash' }` as fallback instead of `null` — to be resolved in Phase 2/3.
- Git has no commits on `main` yet (`git log` failed), so git history scanning could not inspect prior commits.

## Env variables added
- None in Phase 0.

## Next recommended step
1. Start **Docker Desktop** and run `docker compose up -d postgres redis`, then run `npm run check` from the repo root to verify the backend PostgreSQL test suite passes cleanly.
2. Proceed to **Phase 1: Page restructure, design tokens and landing page** once `npm run check` is green.
