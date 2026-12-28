# AgentForge PostgreSQL Database Architecture

## 1. Overview & Design Principles

- **Engine**: PostgreSQL 16 (with `pgcrypto` for `gen_random_uuid()`).
- **Primary Keys**: UUID (`UUID PRIMARY KEY DEFAULT gen_random_uuid()`) across all domain tables.
- **Timestamps**: UTC `TIMESTAMPTZ` (`NOW() AT TIME ZONE 'UTC'`).
- **Database Access**: Node.js `pg` connection pool (`backend/src/config/database.ts`) with `withTransaction()` for multi-step operations and `BaseRepository` (`backend/src/repositories/base.repository.ts`). The Python FastAPI `ai-engine/` remains isolated from direct DB access.
- **Deletion Policies**:
  - `ON DELETE RESTRICT` on financial tables (`wallets`, `payment_transactions`, `payment_receipts`, `settlement_batches`, `revenue_shares`, `blockchain_transactions`, `c402_payment_channels`, `c402_usage_records`, `revenue_records`) and `audit_logs` / `security_events` so financial and audit history cannot be silently cascaded away.
  - `ON DELETE CASCADE` on tightly owned child records (`user_profiles`, `user_sessions`, `team_members`, `agent_versions`, `execution_steps`, `workflow_nodes`, `api_key_scopes`, `notifications`).

## 2. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
  users ||--|| user_profiles : has
  users ||--o{ user_sessions : owns
  users ||--o{ email_verification_tokens : verifies
  users ||--o{ password_reset_tokens : resets
  users ||--o{ teams : owns
  teams ||--o{ team_members : has
  users ||--o{ team_members : joins
  teams ||--o{ team_invitations : sends
  teams ||--o{ workspaces : contains
  workspaces ||--o{ workspace_members : has
  users ||--o{ workspace_members : joins

  agent_categories ||--o{ agents : categorizes
  users ||--o{ agents : owns
  agents ||--o{ agent_versions : versions
  agents ||--o{ agent_tools : configures
  agents ||--o{ agent_reviews : receives
  agents ||--o{ agent_favorites : bookmarked_in
  agents ||--o{ agent_publishing_records : audits

  agents ||--o{ executions : runs
  users ||--o{ executions : triggers
  executions ||--o{ execution_steps : steps
  executions ||--o{ execution_logs : logs
  executions ||--|| execution_metrics : measures
  executions ||--o{ execution_artifacts : produces

  workflows ||--o{ workflow_versions : versions
  workflow_versions ||--o{ workflow_nodes : contains
  workflow_versions ||--o{ workflow_edges : connects
  workflows ||--o{ workflow_executions : runs
  workflow_executions ||--o{ workflow_execution_steps : steps

  pricing_plans ||--o{ subscriptions : defines
  users ||--o{ subscriptions : subscribes
  subscriptions ||--o{ subscription_usage : meters
  agents ||--|| agent_pricing : priced_by
  users ||--o{ revenue_records : earns

  users ||--o{ wallets : registers
  settlement_batches ||--o{ payment_transactions : batches
  payment_transactions ||--o{ payment_receipts : proves
  payment_transactions ||--o{ revenue_shares : splits
  payment_transactions ||--o{ blockchain_transactions : anchors
  wallets ||--o{ c402_payment_channels : funds
  c402_payment_channels ||--o{ c402_usage_records : meters

  users ||--o{ api_keys : owns
  api_keys ||--o{ api_key_scopes : grants
  integrations ||--o{ integration_connections : connects
  webhooks ||--o{ webhook_delivery_logs : logs

  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : assigned_to
  users ||--o{ audit_logs : performs
  users ||--o{ security_events : triggers
  users ||--o{ notifications : receives
  users ||--|| notification_preferences : configures
  users ||--|| user_preferences : customizes
```

## 3. Migration & Rollback Strategy

- Ordered SQL migrations live in `infrastructure/database/migrations/` (`0001` through `0010`), tracked in `schema_migrations`.
- Migrations are idempotent (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `DO $$ ... $$` constraint checks) and executed inside a transaction per file (`BEGIN` / `COMMIT` / `ROLLBACK` in `backend/src/db/migrate.ts`).
- **Rollback Strategy**: Additive forward-only migrations in production; in local development, tables can be dropped in reverse dependency order (`0010` down to `0002`) or recreated via `docker compose down -v`.

## 4. Index Strategy

- Composite B-Tree indexes on high-frequency query paths:
  - `(agent_id, created_at DESC)` on `executions`
  - `(user_id, is_read, created_at DESC)` on `notifications`
  - `(user_id, status)` on `executions`, `subscriptions`, `payment_transactions`, `api_keys`
  - `(retention_expires_at)` on `execution_logs` for scheduled log retention cleanup.
