-- 0011_auth_refresh_tokens_and_rbac_seed.sql
-- Adds rotating refresh_tokens table with token family reuse detection
-- and seeds built-in RBAC permissions & role_permissions mappings.

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES user_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id UUID NOT NULL,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  parent_token_id UUID REFERENCES refresh_tokens(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON refresh_tokens(family_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_session ON refresh_tokens(session_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- Ensure built-in roles exist
INSERT INTO roles (name, description, is_system)
VALUES
  ('Owner', 'Full workspace and billing access', TRUE),
  ('Admin', 'Manage team, agents, and settings', TRUE),
  ('Developer', 'Build, deploy, and test AI agents', TRUE),
  ('Collaborator', 'Edit and share assigned resources', TRUE),
  ('Viewer', 'Read-only access to dashboards', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Seed RBAC permissions
INSERT INTO permissions (code, description, is_high_privilege)
VALUES
  ('agents:read', 'View AI agents and marketplace listings', FALSE),
  ('agents:write', 'Create and edit AI agents', FALSE),
  ('agents:publish', 'Publish or unpublish AI agents', FALSE),
  ('workflows:read', 'View workflows', FALSE),
  ('workflows:write', 'Create and edit workflows', FALSE),
  ('executions:run', 'Trigger agent or workflow executions', FALSE),
  ('wallet:manage', 'Manage wallets and payout requests', TRUE),
  ('api_keys:manage', 'Create and revoke API keys', TRUE),
  ('security:manage', 'Manage security policies and audit logs', TRUE),
  ('billing:manage', 'Manage billing plans and subscriptions', TRUE),
  ('team:manage', 'Manage team members, invitations, and roles', TRUE),
  ('sessions:manage_any', 'Manage sessions for other users (admin)', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Map permissions to roles
-- Owner: all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'Owner'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Admin: all except wallet:manage (or all operational/team/security/billing/api_keys)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'agents:read', 'agents:write', 'agents:publish',
  'workflows:read', 'workflows:write', 'executions:run',
  'api_keys:manage', 'security:manage', 'billing:manage',
  'team:manage', 'sessions:manage_any'
)
WHERE r.name = 'Admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Developer
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'agents:read', 'agents:write', 'agents:publish',
  'workflows:read', 'workflows:write', 'executions:run'
)
WHERE r.name = 'Developer'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Collaborator
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'agents:read', 'agents:write',
  'workflows:read', 'workflows:write', 'executions:run'
)
WHERE r.name = 'Collaborator'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Viewer
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'agents:read', 'workflows:read'
)
WHERE r.name = 'Viewer'
ON CONFLICT (role_id, permission_id) DO NOTHING;
