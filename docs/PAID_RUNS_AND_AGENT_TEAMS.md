# Paid runs and agent teams

How a priced agent is paid for, how credits are added, and how an agent team
(a workflow of existing agents) runs. Added 2026-12-28.

Code: `backend/src/modules/executions/executions.billing.ts`,
`backend/src/modules/wallet/wallet.routes.ts`,
`backend/src/modules/payments/razorpay.routes.ts`,
`backend/src/modules/c402/c402.routes.ts`,
`backend/src/modules/workflows/workflows.executor.ts`.
Tests: `backend/tests/paid-runs.test.ts`, `tests/frontend/team-flow.test.mjs`,
`tests/e2e/payments-and-teams.spec.ts`.

## Who pays

An agent has a price when its listing says `priceAda > 0` (`pricing.tier` `c402`
or `custom`; the older `pricingModel: pay_per_use_c402` key is read too).

- People who can edit the agent (its owner and team editors) always run it free.
- Everyone else pays the price for each run.
- 1 ADA is converted to INR credits at `TESTNET_ADA_INR_RATE` (default 50). This
  is a fixed test rate, not a market price, and every screen that shows it says so.

## POST /executions with a price

Without a `payment` the API answers **402 `PAYMENT_REQUIRED`**:

```json
{ "agentId": "…", "agentName": "…", "resource": "agent:<id>",
  "priceAda": 1, "priceLovelace": 1000000, "pricePaise": 5000,
  "adaInrRate": 50, "isTestnetRate": true, "methods": ["credits", "c402"] }
```

The caller then repeats the request with one of:

| `payment` | What happens |
|---|---|
| `{ "method": "credits" }` | The price is put on hold in the runner's INR credits. 402 `INSUFFICIENT_BALANCE` when short. |
| `{ "method": "c402", "receiptId": "rcpt_…" }` | A signed C402 receipt pays for the run. |

Receipt rules: it must be the caller's own, issued for this agent, in ADA, not
used by another run, and for at least the price. Errors: `RECEIPT_NOT_FOUND`
(404), `RECEIPT_ALREADY_USED` (409), `RECEIPT_TOO_SMALL` (402),
`RECEIPT_SIMULATED` (402, production only, unless `CARDANO_ALLOW_SIMULATION=true` on a test network).

### Settlement

Settlement runs when the run reaches a final state (worker `finalize`, the
cancel route, and the reaper as a safety net). It is idempotent.

| Run ended as | Credits | C402 receipt |
|---|---|---|
| `completed` | Hold captured: `PLATFORM_FEE_BPS` (default 20%) to the platform, the rest to `dev_payable:<owner>:INR` | On-chain receipt: same split in ADA, once per receipt. Simulated receipt: nothing is posted |
| `failed`, `cancelled`, `timed_out` | Hold released back to the runner | Receipt freed, so it can pay for another try |

`GET /executions/:id/payment` returns what paid for a run
(`{ method, currency, amountMinor, status: held | paid | refunded, receiptId, mode }`)
or `null` for a free run. Same visibility as the run itself.

When `PLATFORM_CARDANO_ADDRESS` is set, the payment window offers two ways to
pay with Cardano: from a wallet, or a **practice payment** that moves no money.
Practice payments beside a real address need `CARDANO_ALLOW_SIMULATION=true` and
are never offered in production.

A simulated receipt (a practice payment, or any payment while no address is set) unlocks
a run outside production so the flow can be tried, and never becomes earnings.

## Wallet

Every active account can read its own wallet. Before 2026-12-28 these routes
required the team-Owner permission `wallet:manage`, which locked every new
account out of paying for anything. All wallet queries are scoped to the caller.

- `GET /wallet/topup-options` → `{ razorpay: { configured, keyId }, sandbox, adaInrRate, isTestnetRate }`
- `POST /wallet/test-topup { amountPaise }` adds **sandbox credits**. Offered only
  when `NODE_ENV` is not `production` and Razorpay is not configured. ₹1 to ₹5,000
  per request, ₹50,000 balance cap (422 `SANDBOX_LIMIT`). Recorded in the ledger
  as "Sandbox test credits (not real money)".
- With `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` set, `POST /payments/razorpay/orders`
  creates a real Razorpay order and `POST /payments/razorpay/verify` credits the
  wallet after checking Razorpay's signature. The webhook credits the same order
  at most once (ledger key `rzp_capture:<orderId>`).

**Not verified:** a real Razorpay payment (no keys are configured) and a real
on-chain Cardano payment (needs a browser wallet holding test ADA).

## Agent teams (workflows)

The builder at `/dev/workflows` stores a normal workflow whose graph is one
line: `trigger → steps → output`.

- An `agent` step with `config.agentId` runs as a real execution in the runner's
  name: same queue, worker, engine, access rules and price. `config.prompt` is an
  optional template; left empty, the step receives the previous step's result.
- Templates: `{{input.message}}` (the task), `{{previous.text}}` (the step
  before), `{{<nodeKey>.text}}` (any earlier step). Every step exposes `text`.
- `POST /workflows/:id/run { input, payWithCredits, background }`.
  Paid steps are charged to the runner's credits **only** when `payWithCredits`
  is true; otherwise the step fails with a message that names the price.
  `background: true` answers at once; follow the run with
  `GET /workflows/:id/runs/:runId`, where each step appears when it finishes.
- An agent the runner may not see fails its step exactly like a missing agent.
- Workflow responses never include `webhook_secret_hash` (it is the key that
  signs webhook calls); they return `has_webhook_secret` instead.

Known limit: a background run lives in the API process. If the API restarts
while a team is running, that workflow run stays `running`. The agent runs it
started are unaffected and are settled by the worker as usual.
