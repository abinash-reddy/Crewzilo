-- 0007_monetization_and_subscriptions.sql
-- Pricing plans, agent pricing, subscriptions, usage tracking, coupons, and revenue records.

CREATE TABLE IF NOT EXISTS pricing_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(48) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description TEXT,
  price_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  billing_interval VARCHAR(24) NOT NULL DEFAULT 'monthly'
    CHECK (billing_interval IN ('monthly', 'yearly', 'custom')),
  execution_limit_monthly INTEGER,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS agent_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL UNIQUE REFERENCES agents(id) ON DELETE CASCADE,
  pricing_model VARCHAR(32) NOT NULL DEFAULT 'free'
    CHECK (pricing_model IN ('free', 'pay_per_use_c402', 'subscription')),
  price_per_execution_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  free_tier_limit INTEGER NOT NULL DEFAULT 0,
  c402_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES pricing_plans(id) ON DELETE RESTRICT,
  status VARCHAR(32) NOT NULL DEFAULT 'active'
    CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled', 'expired')),
  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end TIMESTAMPTZ NOT NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS subscription_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  executions_used INTEGER NOT NULL DEFAULT 0,
  executions_limit INTEGER,
  c402_overage_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(48) NOT NULL UNIQUE,
  discount_type VARCHAR(24) NOT NULL CHECK (discount_type IN ('percent', 'fixed_ada')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  max_redemptions INTEGER,
  redemptions_count INTEGER NOT NULL DEFAULT 0,
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS revenue_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  execution_id UUID REFERENCES executions(id) ON DELETE RESTRICT,
  gross_ada NUMERIC(18, 6) NOT NULL,
  platform_fee_ada NUMERIC(18, 6) NOT NULL,
  net_ada NUMERIC(18, 6) NOT NULL,
  source_type VARCHAR(32) NOT NULL
    CHECK (source_type IN ('c402_execution', 'subscription_share', 'workflow_usage')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_subscription_usage_sub_id ON subscription_usage(subscription_id);
CREATE INDEX IF NOT EXISTS idx_revenue_records_dev_time ON revenue_records(developer_user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_revenue_records_agent_id ON revenue_records(agent_id);
