-- Phases 7-10: Razorpay test mode, Cardano wallet links & deposits, C402 nonces & receipts, Escrow & Payouts.
-- Additive and idempotent.

CREATE TABLE IF NOT EXISTS payment_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  method VARCHAR(24) NOT NULL CHECK (method IN ('razorpay', 'cardano', 'c402')),
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'expired')),
  idempotency_key VARCHAR(128) UNIQUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS razorpay_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_intent_id UUID NOT NULL REFERENCES payment_intents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  razorpay_order_id VARCHAR(128) NOT NULL UNIQUE,
  razorpay_payment_id VARCHAR(128),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  status VARCHAR(24) NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
  receipt VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS razorpay_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id VARCHAR(128) NOT NULL UNIQUE,
  event_type VARCHAR(80) NOT NULL,
  razorpay_order_id VARCHAR(128),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS wallet_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nonce VARCHAR(128) NOT NULL UNIQUE,
  domain VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS wallet_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  network VARCHAR(32) NOT NULL DEFAULT 'preprod',
  address VARCHAR(160) NOT NULL,
  stake_address VARCHAR(160),
  wallet_name VARCHAR(64),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (network, address)
);

CREATE TABLE IF NOT EXISTS chain_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_intent_id UUID REFERENCES payment_intents(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  network VARCHAR(32) NOT NULL DEFAULT 'preprod',
  tx_hash VARCHAR(128) NOT NULL UNIQUE,
  from_address VARCHAR(160),
  to_address VARCHAR(160) NOT NULL,
  amount_lovelace BIGINT NOT NULL CHECK (amount_lovelace > 0),
  confirmations INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected')),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS c402_nonces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nonce VARCHAR(128) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  resource VARCHAR(240) NOT NULL,
  amount_lovelace BIGINT NOT NULL CHECK (amount_lovelace >= 0),
  pay_to VARCHAR(160) NOT NULL,
  network VARCHAR(32) NOT NULL DEFAULT 'cardano:preprod',
  tx_hash VARCHAR(128) UNIQUE,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS usage_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id VARCHAR(128) NOT NULL UNIQUE,
  execution_id UUID REFERENCES executions(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  tx_hash VARCHAR(128),
  payload_json JSONB NOT NULL,
  signature_b64 TEXT NOT NULL,
  key_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS payout_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network VARCHAR(32) NOT NULL DEFAULT 'preprod',
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'submitted', 'confirmed', 'failed')),
  tx_hash VARCHAR(128),
  total_lovelace BIGINT NOT NULL DEFAULT 0,
  approved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  batch_id UUID REFERENCES payout_batches(id) ON DELETE SET NULL,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  destination_address VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'approved', 'submitted', 'paid', 'rejected')),
  tx_hash VARCHAR(128),
  approved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS escrows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  payee_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  job_hash VARCHAR(128) NOT NULL,
  amount_lovelace BIGINT NOT NULL CHECK (amount_lovelace > 0),
  deadline TIMESTAMPTZ NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'locked'
    CHECK (status IN ('locked', 'released', 'refunded')),
  tx_hash VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  ledger_transaction_id UUID REFERENCES ledger_transactions(id) ON DELETE SET NULL,
  currency VARCHAR(8) NOT NULL CHECK (currency IN ('INR', 'ADA')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'approved', 'rejected', 'processed')),
  approved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  execution_id UUID REFERENCES executions(id) ON DELETE SET NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution_note TEXT,
  resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
