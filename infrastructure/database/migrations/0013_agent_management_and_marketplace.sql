-- 0013_agent_management_and_marketplace.sql
-- Smallest set of schema changes needed by the Step 5 agent management,
-- versioning and marketplace APIs. Every other behaviour reuses 0004 tables.

-- 1. Version provenance and release notes.
--    created_by:        "created by" is required for version history; 0004 only
--                       records published_by.
--    title:             short release title shown in version history.
--    changelog_entries: structured Added/Improved/Fixed notes ([{category,text}]).
--    source_version_id: the version a rollback (or duplicate) copied its
--                       snapshot from, so rollbacks are auditable.
ALTER TABLE agent_versions
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS title VARCHAR(160),
  ADD COLUMN IF NOT EXISTS changelog_entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_version_id UUID REFERENCES agent_versions(id) ON DELETE SET NULL;

-- Canonical version numbers are plain semver ("2.3.0"); normalise legacy "v2.3.0".
UPDATE agent_versions v
SET version_number = substring(v.version_number FROM 2)
WHERE v.version_number ~ '^v[0-9]+\.[0-9]+\.[0-9]+$'
  AND NOT EXISTS (
    SELECT 1 FROM agent_versions o
    WHERE o.agent_id = v.agent_id AND o.version_number = substring(v.version_number FROM 2)
  );

-- 2. Reference categories used by the marketplace and creation studio UI.
INSERT INTO agent_categories (name, slug, description, sort_order)
VALUES
  ('Coding', 'coding', 'Code generation, debugging, and refactoring agents', 1),
  ('Research', 'research', 'Web research and citation synthesis agents', 2),
  ('Business', 'business', 'Market analysis and business intelligence agents', 3),
  ('Finance', 'finance', 'Financial analysis, reporting, and forecasting agents', 4),
  ('Marketing', 'marketing', 'Content, campaign, and growth marketing agents', 5),
  ('Productivity', 'productivity', 'Task automation and personal productivity agents', 6),
  ('Education', 'education', 'Tutoring, learning, and course-building agents', 7)
ON CONFLICT DO NOTHING;

-- 3. Indexes justified by the new query patterns.
--    Marketplace listing always filters status='published' AND visibility='public'
--    and orders by created_at/id (newest, and the stable tiebreaker).
CREATE INDEX IF NOT EXISTS idx_agents_marketplace_listing
  ON agents (created_at DESC, id DESC)
  WHERE status = 'published' AND visibility = 'public';
--    Tag filter uses the array overlap operator (tags && $1).
CREATE INDEX IF NOT EXISTS idx_agents_tags_gin ON agents USING GIN (tags);
--    Management listing joins agents to the workspaces a user can access.
CREATE INDEX IF NOT EXISTS idx_agents_workspace_id ON agents (workspace_id);
--    Version history is read newest-first per agent.
CREATE INDEX IF NOT EXISTS idx_agent_versions_agent_created
  ON agent_versions (agent_id, created_at DESC);

-- 4. Denormalised counters must reflect real records only (no seeded/fabricated
--    values). From now on the API keeps rating_avg/review_count in step inside
--    the review transactions; execution_count stays 0 until executions exist.
UPDATE agents a
SET rating_avg = COALESCE(r.avg_rating, 0),
    review_count = COALESCE(r.cnt, 0),
    execution_count = COALESCE(e.cnt, 0)
FROM agents a2
LEFT JOIN (
  SELECT agent_id, ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
  FROM agent_reviews GROUP BY agent_id
) r ON r.agent_id = a2.id
LEFT JOIN (
  SELECT agent_id, COUNT(*)::bigint AS cnt FROM executions GROUP BY agent_id
) e ON e.agent_id = a2.id
WHERE a.id = a2.id;
