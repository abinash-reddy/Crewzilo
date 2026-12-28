-- dev_seed.sql — Safe Development-Only Seed Data
-- Uses fictional identities, example.invalid emails, and non-functional hash placeholders.
-- Never seed real credentials, private keys, or live financial transactions.

-- 1. System Roles
INSERT INTO roles (id, name, description, is_system)
VALUES
  ('00000000-0000-4000-8000-000000000101', 'Owner', 'Full workspace and billing access', TRUE),
  ('00000000-0000-4000-8000-000000000102', 'Admin', 'Manage team, agents, and settings', TRUE),
  ('00000000-0000-4000-8000-000000000103', 'Developer', 'Build, deploy, and test AI agents', TRUE),
  ('00000000-0000-4000-8000-000000000104', 'Collaborator', 'Edit and share assigned resources', TRUE),
  ('00000000-0000-4000-8000-000000000105', 'Viewer', 'Read-only access to dashboards', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 2. Demo Developer Account
INSERT INTO users (id, email, username, password_hash, account_status, email_verified)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'abinash@example.invalid',
  'abinash.dev',
  '$2b$10$DEMO_HASH_PLACEHOLDER_NOT_FOR_AUTH_000000000000000000000',
  'active',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_profiles (user_id, full_name, title, bio, location, skills, interests, categories)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'Abinash Kankanala',
  'Full Stack Developer | AI Agent Builder',
  'Demo developer profile for AgentForge local development.',
  'Hyderabad, India',
  ARRAY['React', 'TypeScript', 'Node.js', 'Python', 'Agentic AI'],
  ARRAY['AI Agents', 'Workflows', 'Cardano'],
  ARRAY['Developer', 'AI Architect']
)
ON CONFLICT (user_id) DO NOTHING;

-- 3. Demo Team & Workspace
INSERT INTO teams (id, name, slug, description, owner_id)
VALUES (
  '00000000-0000-4000-8000-000000000201',
  'AgentForge Demo Team',
  'agentforge-demo-team',
  'Development seed team for AgentForge',
  '00000000-0000-4000-8000-000000000001'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO team_members (team_id, user_id, role, membership_status)
VALUES (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000001',
  'Owner',
  'active'
)
ON CONFLICT (team_id, user_id) DO NOTHING;

INSERT INTO workspaces (id, team_id, name, slug, description, owner_id)
VALUES (
  '00000000-0000-4000-8000-000000000301',
  '00000000-0000-4000-8000-000000000201',
  'AI Research',
  'ai-research',
  'R&D, experiments, and new agent prototypes (seed data)',
  '00000000-0000-4000-8000-000000000001'
)
ON CONFLICT (team_id, slug) DO NOTHING;

INSERT INTO workspace_members (workspace_id, user_id, role, membership_status)
VALUES (
  '00000000-0000-4000-8000-000000000301',
  '00000000-0000-4000-8000-000000000001',
  'Owner',
  'active'
)
ON CONFLICT (workspace_id, user_id) DO NOTHING;

-- 4. Agent Categories & Sample Agents
INSERT INTO agent_categories (id, name, slug, description, sort_order)
VALUES
  ('00000000-0000-4000-8000-000000000401', 'Coding', 'coding', 'Code generation, debugging, and refactoring agents', 1),
  ('00000000-0000-4000-8000-000000000402', 'Research', 'research', 'Web research and citation synthesis agents', 2),
  ('00000000-0000-4000-8000-000000000403', 'Business', 'business', 'Market analysis and business intelligence agents', 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO agents (
  id, owner_id, workspace_id, category_id, name, slug, short_description,
  tags, visibility, status, model_config_ref, pricing_config
)
VALUES
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000401',
    'CodeGen Pro',
    'codegen-pro',
    'Generate, explain and refactor code across multiple languages (demo seed).',
    ARRAY['Code Generation', 'Debugging', 'Refactoring'],
    'public',
    'published',
    '{"provider":"gemini","model":"gemini-2.5-flash","temperature":0.2}'::jsonb,
    '{"model":"pay_per_use_c402","priceAda":2}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000502',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000402',
    'ResearchAI',
    'research-ai',
    'Deep research, summarization and insights with source citations (demo seed).',
    ARRAY['Web Research', 'Summarization', 'Citations'],
    'public',
    'published',
    '{"provider":"gemini","model":"gemini-2.5-flash","temperature":0.3}'::jsonb,
    '{"model":"pay_per_use_c402","priceAda":1.5}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000503',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000403',
    'MarketSense',
    'market-sense',
    'AI-powered market and competitor analysis with actionable insights (demo seed).',
    ARRAY['Market Research', 'Competitor Analysis'],
    'public',
    'published',
    '{"provider":"openai","model":"gpt-4o-mini","temperature":0.4}'::jsonb,
    '{"model":"free","priceAda":0}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO agent_versions (id, agent_id, version_number, status, changelog, system_prompt)
VALUES (
  '00000000-0000-4000-8000-000000000601',
  '00000000-0000-4000-8000-000000000501',
  '2.3.0',
  'published',
  'Initial seed version for CodeGen Pro',
  'You are CodeGen Pro, an AI coding assistant.'
)
ON CONFLICT (agent_id, version_number) DO NOTHING;

UPDATE agents
SET current_published_version_id = '00000000-0000-4000-8000-000000000601'
WHERE id = '00000000-0000-4000-8000-000000000501'
  AND current_published_version_id IS NULL;

-- 5. Example Workflow
INSERT INTO workflows (id, owner_id, workspace_id, name, description, status, trigger_config)
VALUES (
  '00000000-0000-4000-8000-000000000701',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000301',
  'Research & Summary Pipeline (Demo)',
  'Example multi-agent workflow seed',
  'draft',
  '{"triggerType":"manual"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO workflow_versions (id, workflow_id, version_number, status, definition_jsonb, created_by)
VALUES (
  '00000000-0000-4000-8000-000000000711',
  '00000000-0000-4000-8000-000000000701',
  1,
  'draft',
  '{"nodes":["trigger-1","agent-1","output-1"]}'::jsonb,
  '00000000-0000-4000-8000-000000000001'
)
ON CONFLICT (workflow_id, version_number) DO NOTHING;

INSERT INTO workflow_nodes (workflow_version_id, node_key, node_type, label, position_x, position_y)
VALUES
  ('00000000-0000-4000-8000-000000000711', 'trigger-1', 'trigger', 'Manual Trigger', 100, 120),
  ('00000000-0000-4000-8000-000000000711', 'agent-1', 'ai_agent', 'ResearchAI', 360, 120),
  ('00000000-0000-4000-8000-000000000711', 'output-1', 'output', 'Summary Output', 620, 120)
ON CONFLICT (workflow_version_id, node_key) DO NOTHING;

INSERT INTO workflow_edges (workflow_version_id, edge_key, source_node_key, target_node_key)
VALUES
  ('00000000-0000-4000-8000-000000000711', 'edge-1', 'trigger-1', 'agent-1'),
  ('00000000-0000-4000-8000-000000000711', 'edge-2', 'agent-1', 'output-1')
ON CONFLICT (workflow_version_id, edge_key) DO NOTHING;

-- 6. Sample Pricing Plans
INSERT INTO pricing_plans (code, name, description, price_ada, billing_interval, execution_limit_monthly, features)
VALUES
  ('free', 'Free', 'Community starter tier (demo)', 0, 'monthly', 100, '["100 executions/month","Sandbox access"]'::jsonb),
  ('starter', 'Starter', 'For solo agent builders (demo)', 10, 'monthly', 5000, '["5,000 executions/month","Email support"]'::jsonb),
  ('pro', 'Pro', 'Full C402 monetization & analytics (demo)', 50, 'monthly', 50000, '["50,000 executions/month","C402 payments","Priority support"]'::jsonb),
  ('enterprise', 'Enterprise', 'Custom enterprise deployment (demo)', 0, 'custom', NULL, '["Unlimited executions","Custom settlement"]'::jsonb)
ON CONFLICT (code) DO NOTHING;
