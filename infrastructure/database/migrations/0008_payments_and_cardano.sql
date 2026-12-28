-- 0008_payments_and_cardano.sql
-- Wallets (public metadata only), payment transactions, receipts, settlement batches,
-- revenue shares, blockchain transactions, and C402 off-chain metering channels.
-- Financial records use ON DELETE RESTRICT to prevent cascading deletion of audit history.

CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  network VARCHAR(32) NOT NULL DEFAULT 'cardano_preview'
    CHECK (network IN ('cardano_preview', 'cardano_preprod', 'cardano_mainnet')),
  address_bech32 VARCHAR(160) NOT NULL,
  label VARCHAR(80),
  verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'verified', 'revoked')),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  CONSTRAINT uq_wallet_network_address UNIQUE (network, address_bech32)
);

CREATE TABLE IF NOT EXISTS settlement_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_reference VARCHAR(80) NOT NULL UNIQUE,
  network VARCHAR(32) NOT NULL DEFAULT 'cardano_preview',
  total_amount_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  status VARCHAR(32) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'submitted', 'settled', 'failed')),
  scheduled_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  wallet_id UUID REFERENCES wallets(id) ON DELETE RESTRICT,
  settlement_batch_id UUID REFERENCES settlement_batches(id) ON DELETE RESTRICT,
  tx_type VARCHAR(32) NOT NULL
    CHECK (tx_type IN ('earning', 'payout', 'c402_payment', 'refund', 'settlement')),
  amount_ada NUMERIC(18, 6) NOT NULL,
  currency VARCHAR(16) NOT NULL DEFAULT 'ADA',
  status VARCHAR(32) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'verified', 'settled', 'failed', 'cancelled')),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS payment_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_transaction_id UUID NOT NULL REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  receipt_identifier VARCHAR(128) NOT NULL UNIQUE,
  signature_algorithm VARCHAR(48) NOT NULL DEFAULT 'Ed25519',
  receipt_signature_ref TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS revenue_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_transaction_id UUID NOT NULL REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  share_percent NUMERIC(5, 2) NOT NULL CHECK (share_percent > 0 AND share_percent <= 100),
  amount_ada NUMERIC(18, 6) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS blockchain_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_transaction_id UUID NOT NULL REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  network VARCHAR(32) NOT NULL,
  tx_hash VARCHAR(128) NOT NULL UNIQUE,
  block_height BIGINT,
  confirmations INTEGER NOT NULL DEFAULT 0,
  onchain_status VARCHAR(32) NOT NULL DEFAULT 'submitted'
    CHECK (onchain_status IN ('submitted', 'confirmed', 'finalized', 'failed')),
  submitted_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS c402_payment_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  wallet_id UUID REFERENCES wallets(id) ON DELETE RESTRICT,
  channel_identifier VARCHAR(128) NOT NULL UNIQUE,
  network VARCHAR(32) NOT NULL DEFAULT 'cardano_preview',
  deposit_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  spent_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  status VARCHAR(32) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'settling', 'closed', 'expired')),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS c402_usage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES c402_payment_channels(id) ON DELETE RESTRICT,
  execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE RESTRICT,
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  units_consumed INTEGER NOT NULL DEFAULT 1,
  unit_price_ada NUMERIC(18, 6) NOT NULL,
  total_ada NUMERIC(18, 6) NOT NULL,
  receipt_identifier VARCHAR(128) NOT NULL UNIQUE,
  settled_in_batch_id UUID REFERENCES settlement_batches(id) ON DELETE RESTRICT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_user_status ON payment_transactions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_tx_batch_id ON payment_transactions(settlement_batch_id);
CREATE INDEX IF NOT EXISTS idx_blockchain_tx_payment_id ON blockchain_transactions(payment_transaction_id);
CREATE INDEX IF NOT EXISTS idx_c402_channels_user_id ON c402_payment_channels(user_id);
CREATE INDEX IF NOT EXISTS idx_c402_usage_channel_id ON c402_usage_records(channel_id, recorded_at DESC);
