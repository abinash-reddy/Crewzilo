# Phase 1 Report — Page Restructure, Design Tokens & Landing Page

## What was built
- **Design Tokens & Theme System**:
  - Added Night forest (default dark) and Paper forest (light) CSS variables in `src/index.css` mapped into `@theme`, with `ThemeProvider` / `useTheme` (`src/lib/theme.tsx`) persisting user choice in `af.theme`.
  - Wrapped root app in `QueryClientProvider` (`@tanstack/react-query`) in `src/main.tsx`.
- **Page Map & Navigation (`src/App.tsx`, `src/components/developer/appNav.ts`, `DeveloperSidebar.tsx`)**:
  - Implemented route-level code splitting (`React.lazy` + `Suspense`), reducing the main entry bundle from ~2.7 MB to 458.61 kB.
  - Added new pages: `HomePage` (`/app`), `PublisherProfilePage` (`/publishers/:handle`), `LegalMarkdownPage` (`/legal/*`), and `AdminPage` (`/admin` with 8 tabs and live `/api/v1/health` integration).
  - Reorganized sidebar into **App**, **Developer**, and **Admin** groups based on user role, removing demo pills.
  - Added `<Navigate replace />` redirects for all legacy `/app/developer/*`, `/developers`, `/privacy`, `/terms`, `/signin`, and `/get-started` routes.
- **Legal Drafts (`NEEDS LEGAL REVIEW`)**:
  - `content/legal/terms.md` (**NEEDS LEGAL REVIEW**)
  - `content/legal/privacy.md` (**NEEDS LEGAL REVIEW**)
  - `content/legal/refunds.md` (**NEEDS LEGAL REVIEW**)
  - `content/legal/developer-agreement.md` (**NEEDS LEGAL REVIEW**)
  - `content/legal/acceptable-use.md` (**NEEDS LEGAL REVIEW**)
- **Public Backend Endpoints (`backend/src/modules/public/public.routes.ts`)**:
  - `GET /api/v1/public/stats`: queries real PostgreSQL counts (`agents`, `executions`, `users`) and gates visibility via `PUBLIC_STATS_MIN_AGENTS`.
  - `GET /api/v1/public/pricing`: returns server-configured `PLATFORM_FEE_BPS` and active `pricing_plans` rows.
- **12-Section Landing Page (`src/components/landing/LandingV2.tsx`, `src/pages/LandingPage.tsx`)**:
  - Implemented all 12 sections from `docs/design/landing.md` with Night forest tokens, Bricolage Grotesque / Instrument Sans / JetBrains Mono, `motion` animations respecting `prefers-reduced-motion`, live `/api/v1/marketplace/agents`, `/api/v1/public/stats`, `/api/v1/public/pricing`, and `/api/v1/health` status dot.

## Files changed
- `src/index.css`, `src/main.tsx`, `src/lib/theme.tsx`, `src/App.tsx`
- `src/components/developer/appNav.ts`, `src/components/developer/DeveloperSidebar.tsx`
- `src/components/landing/LandingV2.tsx`, `src/pages/LandingPage.tsx`
- `src/pages/HomePage.tsx`, `src/pages/PublisherProfilePage.tsx`, `src/pages/LegalPage.tsx`, `src/pages/AdminPage.tsx`
- `src/features/auth/components/ProtectedRoute.tsx`
- `content/legal/*.md` (5 files)
- `backend/src/config/env.ts`, `backend/src/modules/public/public.routes.ts`, `backend/src/routes/v1/index.ts`, `backend/tests/public-routes.test.ts`

## Migrations added
- None.

## Endpoints added or changed
- `GET /api/v1/public/stats` (added)
- `GET /api/v1/public/pricing` (added)

## Tests run with exact counts and commands
- `npm run build`: **PASS** (0 errors, `3786` modules transformed).
- `npm run lint`: **PASS** (0 errors, 23 warnings).
- `npm run typecheck`: **PASS** (0 errors).
- `npm test`: **PASS** (55 passed, 0 failed).
- `npm --prefix backend run typecheck`: **PASS** (0 errors).
- `npx tsx --import ./tests/setup.ts --test tests/public-routes.test.ts` (in `backend/`): **PASS** (2 passed, 0 failed).

## What was verified manually and how
- Verified route-level chunk splitting in Vite build output (`dist/assets/LandingPage-*.js`, `HomePage-*.js`, `AdminPage-*.js`, `LegalPage-*.js`, `PublisherProfilePage-*.js`).

## What is still mocked or missing
- Playwright smoke test + Lighthouse mobile performance/accessibility >= 90 audit not yet run in browser in this session.
- Legacy app/developer sub-pages (Workflows, Wallet, Analytics, Earnings, Security, Notifications) still retain their internal demo stores until Phases 4–11 wire them to real backend modules.

## Known risks
- `AdminPage` currently renders a shell with live `/health` and empty states for other tabs; full `/admin` backend endpoints will be added in Phase 11.

## Env variables added
- `PUBLIC_STATS_MIN_AGENTS` (default `6`)
- `PLATFORM_FEE_BPS` (default `2000`)

## Next recommended step
- Proceed to **Phase 2: Execution engine** (audit & fix the failing `executions.test.ts:441` assertion, verify BullMQ/Redis queue, stalled-job recovery, SSE streaming, cancellation, idempotency, and real Gemini free-tier run).
