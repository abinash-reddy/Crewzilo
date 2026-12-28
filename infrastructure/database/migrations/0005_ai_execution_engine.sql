-- 0005_ai_execution_engine.sql
-- Execution records, steps, logs (with retention), metrics, and artifacts.

CREATE TABLE IF NOT EXISTS executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  agent_version_id UUID REFERENCES agent_versions(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  trigger_source VARCHAR(32) NOT NULL DEFAULT 'playground'
    CHECK (trigger_source IN ('playground', 'api', 'workflow', 'schedule', 'marketplace')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  cost_ada NUMERIC(18, 6) NOT NULL DEFAULT 0.000000,
  cost_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_code VARCHAR(64),
  error_message TEXT,
  retention_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS execution_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
  step_index INTEGER NOT NULL,
  step_name VARCHAR(120) NOT NULL,
  step_type VARCHAR(48) NOT NULL,
  status VARCHAR(32) NOT NULL
    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'skipped')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  token_usage JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
  level VARCHAR(16) NOT NULL CHECK (level IN ('DEBUG', 'INFO', 'WARN', 'ERROR')),
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  retention_expires_at TIMESTAMPTZ,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS execution_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL UNIQUE REFERENCES executions(id) ON DELETE CASCADE,
  cpu_ms INTEGER,
  memory_mb INTEGER,
  latency_ms INTEGER,
  model_provider VARCHAR(64),
  model_name VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE TABLE IF NOT EXISTS execution_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
  artifact_type VARCHAR(48) NOT NULL,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120),
  size_bytes BIGINT NOT NULL DEFAULT 0,
  storage_ref TEXT NOT NULL,
  checksum_sha256 VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_executions_agent_created ON executions(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_executions_user_status ON executions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_execution_steps_exec_id ON execution_steps(execution_id, step_index);
CREATE INDEX IF NOT EXISTS idx_execution_logs_exec_time ON execution_logs(execution_id, logged_at);
CREATE INDEX IF NOT EXISTS idx_execution_logs_retention ON execution_logs(retention_expires_at);
CREATE INDEX IF NOT EXISTS idx_execution_artifacts_exec_id ON execution_artifacts(execution_id);
