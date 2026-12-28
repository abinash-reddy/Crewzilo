-- 0014_execution_runtime.sql
-- Step 6: execution runtime. Extends the 0005 execution tables (no new tables)
-- with what a reliable, observable queue-backed runtime needs:
--   * full state machine (pending, timed_out) and lifecycle bookkeeping
--     (attempts, worker lease, cancellation request, retry scheduling);
--   * idempotent creation (per-user idempotency key + request fingerprint);
--   * stored input/output and real size/step/tool counters;
--   * ordered, de-duplicable logs linked to steps;
--   * nullable token metrics (NULL = provider did not report; never invented).

-- ---------------------------------------------------------------------------
-- executions
-- ---------------------------------------------------------------------------
ALTER TABLE executions DROP CONSTRAINT IF EXISTS executions_status_check;
ALTER TABLE executions ADD CONSTRAINT executions_status_check
  CHECK (status IN ('queued', 'pending', 'running', 'completed', 'failed', 'cancelled', 'timed_out'));

ALTER TABLE executions
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
  ADD COLUMN IF NOT EXISTS request_fingerprint VARCHAR(64),
  ADD COLUMN IF NOT EXISTS execution_type VARCHAR(32) NOT NULL DEFAULT 'agent_chat',
  ADD COLUMN IF NOT EXISTS input JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- Agent configuration frozen at submission (system prompt, model, tools).
  -- Server-side only: never returned by the API.
  ADD COLUMN IF NOT EXISTS run_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS output JSONB,
  ADD COLUMN IF NOT EXISTS limits JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS error_details JSONB,
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS worker_id VARCHAR(120),
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS available_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS input_size_bytes INTEGER,
  ADD COLUMN IF NOT EXISTS output_size_bytes INTEGER,
  ADD COLUMN IF NOT EXISTS step_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tool_call_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_wait_ms INTEGER,
  ADD COLUMN IF NOT EXISTS mode VARCHAR(16) NOT NULL DEFAULT 'release',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'executions_attempts_check'
  ) THEN
    ALTER TABLE executions ADD CONSTRAINT executions_attempts_check
      CHECK (attempts >= 0 AND max_attempts BETWEEN 1 AND 10);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'executions_mode_check'
  ) THEN
    ALTER TABLE executions ADD CONSTRAINT executions_mode_check
      CHECK (mode IN ('release', 'test'));
  END IF;
END $$;

-- One execution per (user, idempotency key).
CREATE UNIQUE INDEX IF NOT EXISTS uq_executions_user_idempotency
  ON executions (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Reaper / queue recovery scans.
CREATE INDEX IF NOT EXISTS idx_executions_status_available
  ON executions (status, available_at) WHERE status IN ('queued', 'pending', 'running');
CREATE INDEX IF NOT EXISTS idx_executions_workspace_created
  ON executions (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_executions_user_created
  ON executions (user_id, created_at DESC, id DESC);

-- ---------------------------------------------------------------------------
-- execution_steps: cancelled/timed_out outcomes, metadata, idempotent writes
-- ---------------------------------------------------------------------------
ALTER TABLE execution_steps DROP CONSTRAINT IF EXISTS execution_steps_status_check;
ALTER TABLE execution_steps ADD CONSTRAINT execution_steps_status_check
  CHECK (status IN ('queued', 'running', 'completed', 'failed', 'skipped', 'cancelled', 'timed_out'));
ALTER TABLE execution_steps
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS uq_execution_steps_exec_index
  ON execution_steps (execution_id, step_index);

-- ---------------------------------------------------------------------------
-- execution_logs: ordering, event type, step link, de-duplication
-- ---------------------------------------------------------------------------
ALTER TABLE execution_logs
  ADD COLUMN IF NOT EXISTS seq INTEGER,
  ADD COLUMN IF NOT EXISTS event_type VARCHAR(48) NOT NULL DEFAULT 'log',
  ADD COLUMN IF NOT EXISTS step_id UUID REFERENCES execution_steps(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_execution_logs_exec_seq
  ON execution_logs (execution_id, seq) WHERE seq IS NOT NULL;

-- ---------------------------------------------------------------------------
-- execution_metrics: real measurements only (NULL when not measured)
-- ---------------------------------------------------------------------------
ALTER TABLE execution_metrics
  ADD COLUMN IF NOT EXISTS duration_ms INTEGER,
  ADD COLUMN IF NOT EXISTS queue_wait_ms INTEGER,
  ADD COLUMN IF NOT EXISTS input_size_bytes INTEGER,
  ADD COLUMN IF NOT EXISTS output_size_bytes INTEGER,
  ADD COLUMN IF NOT EXISTS step_count INTEGER,
  ADD COLUMN IF NOT EXISTS tool_call_count INTEGER,
  ADD COLUMN IF NOT EXISTS input_tokens INTEGER,
  ADD COLUMN IF NOT EXISTS output_tokens INTEGER,
  ADD COLUMN IF NOT EXISTS total_tokens INTEGER,
  ADD COLUMN IF NOT EXISTS provider_simulated BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- execution_artifacts: retention
-- ---------------------------------------------------------------------------
ALTER TABLE execution_artifacts
  ADD COLUMN IF NOT EXISTS retention_expires_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_execution_artifacts_retention
  ON execution_artifacts (retention_expires_at) WHERE retention_expires_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- agents.execution_count now counts completed executions only, so failed or
-- abusive runs do not inflate marketplace popularity.
-- ---------------------------------------------------------------------------
UPDATE agents a
SET execution_count = COALESCE(e.cnt, 0)
FROM agents a2
LEFT JOIN (
  SELECT agent_id, COUNT(*)::bigint AS cnt FROM executions WHERE status = 'completed' GROUP BY agent_id
) e ON e.agent_id = a2.id
WHERE a.id = a2.id;
