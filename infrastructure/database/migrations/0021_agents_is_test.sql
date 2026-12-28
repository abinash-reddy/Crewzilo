-- Phase 2 (Upgrade Spec v2): Mark test fixtures explicitly so marketplace never leaks them.
-- Additive and idempotent.

ALTER TABLE agents
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_agents_marketplace_clean
  ON agents (status, visibility, is_test);
