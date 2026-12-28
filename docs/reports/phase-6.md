# Phase 6 Report — Ledger, Pricing & Subscriptions

## What was built
- **Migration `0019_ledger_and_pricing.sql`**:
  - Added `ledger_accounts`, `ledger_transactions`, `ledger_entries` (integer-only `balance_minor` / `amount_minor` for `INR` paise and `ADA` lovelace).
  - Added `holds`, `price_quotes` (10-minute expiry, `is_testnet_rate`), and `entitlements`.
  - Extended `agent_pricing` with `pricing_mode` (`free`, `per_run`, `metered`, `subscription`), `per_run_paise`, `metered_per_1k_paise`, `max_per_run_paise`.
- **Double-Entry Ledger Service (`backend/src/modules/ledger/ledger.service.ts`)**:
  - `postTransaction`: enforces safe integers, minimum 2 entries, `SUM(amount_minor) = 0`, optional `Idempotency-Key`, and shared `PoolClient` support (fixed `placeHold` nested-transaction deadlock).
  - `getUserBalance`, `grantCredits`, `placeHold`, `captureHold` (with `PLATFORM_FEE_BPS` split across `platform_revenue`, `provider_cost`, `dev_payable`, and remainder release), `releaseHold`, `quoteAgentRun`, and `reconcileAllBalances`.
- **Wallet & Admin Endpoints**:
  - `backend/src/modules/wallet/wallet.routes.ts` mounted at `/api/v1/wallet` (`GET /balance`, `GET /transactions`, `POST /quotes`, `GET /subscriptions`).
  - `backend/src/modules/admin/admin.routes.ts`: added `POST /grant-credits` (idempotent, audited) and `GET /reconcile`.
- **Frontend Wallet Integration**:
  - Added `src/features/wallet/api/walletApi.ts` and live ledger summary bar in `src/features/wallet/WalletPage.tsx`.

## Files changed
- `infrastructure/database/migrations/0019_ledger_and_pricing.sql`
- `backend/src/config/env.ts` (`TESTNET_ADA_INR_RATE`)
- `backend/src/modules/ledger/ledger.service.ts`
- `backend/src/modules/wallet/wallet.routes.ts`
- `backend/src/modules/admin/admin.routes.ts`
- `backend/src/routes/v1/index.ts`
- `backend/tests/ledger.test.ts`
- `backend/tests/database-schema.test.ts`
- `src/features/wallet/api/walletApi.ts`
- `src/features/wallet/WalletPage.tsx`

## Migrations added
- `0019_ledger_and_pricing.sql`

## Tests run with exact counts and commands
- `npx --prefix backend tsx --import ./backend/tests/setup.ts --test backend/tests/ledger.test.ts`: **2/2 passed** (including double-entry rejection, idempotent grant, hold -> capture -> fee split -> remainder release -> reconciliation).

## What is still mocked or missing
- Full subscription checkout & nightly cron reconciliation job will connect in Phases 7 & 11.

## Known risks
- None blocking Phase 7.

## Env variables added
- `TESTNET_ADA_INR_RATE`

## Next recommended step
- Proceed to Phase 7 — Razorpay test mode top-ups.
