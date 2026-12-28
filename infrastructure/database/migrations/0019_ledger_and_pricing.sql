-- Phase 6: Double-entry integer ledger (INR in paise, ADA in lovelace), holds, quotes, entitlements.
-- Additive and idempotent.

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_key VARCHAR(160) NOT NULL UNIQUE,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  balance_minor BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS ledger_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key VARCHAR(128) UNIQUE,
  tx_type VARCHAR(32) NOT NULL
    CHECK (tx_type IN ('credit_grant', 'topup', 'hold', 'capture', 'release', 'refund', 'payout', 'adjustment')),
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  reference_type VARCHAR(48),
  reference_id VARCHAR(128),
  description TEXT,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES ledger_transactions(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_account ON ledger_entries(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_tx ON ledger_entries(transaction_id);

CREATE TABLE IF NOT EXISTS holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  execution_id UUID REFERENCES executions(id) ON DELETE SET NULL,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  captured_minor BIGINT NOT NULL DEFAULT 0 CHECK (captured_minor >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'captured', 'released', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_holds_user_status ON holds(user_id, status);

CREATE TABLE IF NOT EXISTS price_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pricing_model VARCHAR(32) NOT NULL CHECK (pricing_model IN ('free', 'per_run', 'metered', 'subscription')),
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  quoted_max_minor BIGINT NOT NULL CHECK (quoted_max_minor >= 0),
  unit_rate_minor BIGINT NOT NULL DEFAULT 0,
  ada_inr_rate NUMERIC(12, 4),
  is_testnet_rate BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES pricing_plans(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
  monthly_limit INTEGER,
  used_this_period INTEGER NOT NULL DEFAULT 0,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

ALTER TABLE agent_pricing
  ADD COLUMN IF NOT EXISTS pricing_mode VARCHAR(32) NOT NULL DEFAULT 'free'
    CHECK (pricing_mode IN ('free', 'per_run', 'metered', 'subscription')),
  ADD COLUMN IF NOT EXISTS per_run_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS metered_per_1k_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_per_run_paise BIGINT NOT NULL DEFAULT 0;
