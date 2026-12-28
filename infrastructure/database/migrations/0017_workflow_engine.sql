-- Phase 4: Workflow engine (topological runs, cron/webhook triggers, per-node retries & cost).
-- Additive and idempotent.

ALTER TABLE workflows
  ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS webhook_secret_hash VARCHAR(128),
  ADD COLUMN IF NOT EXISTS cron_expression VARCHAR(80),
  ADD COLUMN IF NOT EXISTS next_run_at TIMESTAMPTZ;

ALTER TABLE workflow_executions
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
  ADD COLUMN IF NOT EXISTS trigger_type VARCHAR(32) NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS total_cost_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_cost_lovelace BIGINT NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS uq_workflow_exec_idempotency
  ON workflow_executions (workflow_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE workflow_execution_steps
  ADD COLUMN IF NOT EXISTS attempt INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS cost_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_lovelace BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS input_summary JSONB NOT NULL DEFAULT '{}'::jsonb;
