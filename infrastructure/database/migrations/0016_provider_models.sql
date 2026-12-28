-- Phase 3: Multi-provider AI models catalog & team BYOK credentials.
-- Additive and idempotent.

-- 1. Database-backed provider_models table (replaces hardcoded model ID lists).
CREATE TABLE IF NOT EXISTS provider_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(32) NOT NULL,
  model_id VARCHAR(120) NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  context_window INTEGER,
  max_output_tokens INTEGER,
  supports_tools BOOLEAN NOT NULL DEFAULT TRUE,
  supports_streaming BOOLEAN NOT NULL DEFAULT TRUE,
  input_cost_per_million_usd NUMERIC(14, 6),
  output_cost_per_million_usd NUMERIC(14, 6),
  is_free_tier BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  rpm INTEGER,
  rpd INTEGER,
  training_notice TEXT,
  generation_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  UNIQUE (provider, model_id)
);

CREATE INDEX IF NOT EXISTS idx_provider_models_provider_enabled
  ON provider_models (provider, enabled);

-- 2. Extend ai_provider_credentials provider check to include groq and openrouter.
ALTER TABLE ai_provider_credentials
  DROP CONSTRAINT IF EXISTS ai_provider_credentials_provider_check;

ALTER TABLE ai_provider_credentials
  ADD CONSTRAINT ai_provider_credentials_provider_check
  CHECK (provider IN ('openai', 'anthropic', 'gemini', 'nvidia', 'groq', 'openrouter'));

-- 3. Team-level BYOK credentials (resolution order: agent/user BYOK -> team key -> platform free-tier key).
CREATE TABLE IF NOT EXISTS team_provider_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL CHECK (provider IN ('openai', 'anthropic', 'gemini', 'nvidia', 'groq', 'openrouter')),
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
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  UNIQUE (team_id, provider)
);
