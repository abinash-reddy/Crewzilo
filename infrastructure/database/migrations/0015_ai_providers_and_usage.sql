-- Step 7: multi-provider AI integration.
-- Additive and idempotent. Existing rows and columns are untouched.

-- 1. User-managed provider credentials, encrypted with AES-256-GCM.
--    The master key lives outside the database (AI_CREDENTIAL_ENCRYPTION_KEY).
--    Plaintext keys are never stored; `key_hint` holds only the last 4 characters.
CREATE TABLE IF NOT EXISTS ai_provider_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL CHECK (provider IN ('openai', 'anthropic', 'gemini', 'nvidia')),
  label VARCHAR(80) NOT NULL,
  ciphertext TEXT NOT NULL,
  iv VARCHAR(32) NOT NULL,
  auth_tag VARCHAR(32) NOT NULL,
  key_version SMALLINT NOT NULL,
  key_hint VARCHAR(8) NOT NULL,
  validation_status VARCHAR(16) NOT NULL DEFAULT 'unchecked'
    CHECK (validation_status IN ('unchecked', 'valid', 'invalid', 'error')),
  validation_error VARCHAR(64),
  last_validated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
-- One active key per user and provider keeps credential resolution unambiguous.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_credentials_user_provider ON ai_provider_credentials (user_id, provider);

-- 2. One row per model call (several per execution: tool loops, retries, fallback).
CREATE TABLE IF NOT EXISTS execution_model_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
  call_index INTEGER NOT NULL,
  turn INTEGER,
  attempt INTEGER,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(120) NOT NULL,
  requested_provider VARCHAR(32),
  requested_model VARCHAR(120),
  fallback_reason VARCHAR(64),
  credential_source VARCHAR(16),
  simulated BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL CHECK (status IN ('completed', 'failed')),
  error_code VARCHAR(64),
  -- Provider-reported usage only; NULL when not reported (never zero-filled).
  input_tokens INTEGER,
  output_tokens INTEGER,
  total_tokens INTEGER,
  duration_ms INTEGER,
  provider_request_id VARCHAR(160),
  finish_reason VARCHAR(48),
  streamed BOOLEAN NOT NULL DEFAULT FALSE,
  -- Estimated cost only when verified pricing exists; NULL otherwise.
  estimated_cost_usd NUMERIC(14, 6),
  pricing_version VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  UNIQUE (execution_id, call_index)
);
CREATE INDEX IF NOT EXISTS idx_model_calls_provider_created ON execution_model_calls (provider, created_at DESC);

-- 3. Execution-level aggregates.
ALTER TABLE execution_metrics
  ADD COLUMN IF NOT EXISTS model_call_count INTEGER,
  ADD COLUMN IF NOT EXISTS requested_provider VARCHAR(32),
  ADD COLUMN IF NOT EXISTS requested_model VARCHAR(120),
  ADD COLUMN IF NOT EXISTS fallback_reason VARCHAR(64),
  ADD COLUMN IF NOT EXISTS credential_source VARCHAR(16),
  ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(14, 6),
  ADD COLUMN IF NOT EXISTS pricing_version VARCHAR(40);
