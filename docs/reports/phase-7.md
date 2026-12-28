# Phase 7 Report — Razorpay Test Mode Top-Ups

## What was built
- Added migration `0020_payments_c402_escrow.sql` (`payment_intents`, `razorpay_orders`, `razorpay_events`).
- Added `backend/src/modules/payments/razorpay.routes.ts` mounted at `/api/v1/payments`:
  - `POST /razorpay/orders` (server-side order creation in integer paise).
  - `POST /razorpay/verify` (HMAC-SHA256 verification with `crypto.timingSafeEqual`).
  - `POST /webhook` (signed `payment.captured` webhook as source of truth, idempotent `razorpay_events` dedupe, double-entry ledger top-up `external_razorpay:INR -> user_credits:{id}:INR`, handles `payment.failed` and `refund.processed`).
- Added `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` to `backend/src/config/env.ts`.

## Tests run
- `backend/tests/phases-7-11.test.ts`: Razorpay order creation, signed webhook ledger capture, and duplicate webhook deduplication **PASS**.

## Still needed for live test mode
- Supply real Razorpay test-mode keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) in `backend/.env`.
