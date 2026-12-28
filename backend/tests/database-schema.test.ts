import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const MIGRATIONS_DIR = path.resolve(__dirname, '../../infrastructure/database/migrations')
const SEED_PATH = path.resolve(__dirname, '../../infrastructure/database/seeds/dev_seed.sql')

const REQUIRED_TABLES = [
  'users',
  'user_profiles',
  'user_sessions',
  'email_verification_tokens',
  'password_reset_tokens',
  'teams',
  'team_members',
  'team_invitations',
  'workspaces',
  'workspace_members',
  'agent_categories',
  'agents',
  'agent_versions',
  'agent_tools',
  'agent_reviews',
  'agent_favorites',
  'agent_publishing_records',
  'executions',
  'execution_steps',
  'execution_logs',
  'execution_metrics',
  'execution_artifacts',
  'workflows',
  'workflow_versions',
  'workflow_nodes',
  'workflow_edges',
  'workflow_executions',
  'workflow_execution_steps',
  'pricing_plans',
  'agent_pricing',
  'subscriptions',
  'subscription_usage',
  'coupons',
  'revenue_records',
  'wallets',
  'settlement_batches',
  'payment_transactions',
  'payment_receipts',
  'revenue_shares',
  'blockchain_transactions',
  'c402_payment_channels',
  'c402_usage_records',
  'api_keys',
  'api_key_scopes',
  'integrations',
  'integration_connections',
  'webhooks',
  'webhook_delivery_logs',
  'roles',
  'permissions',
  'role_permissions',
  'audit_logs',
  'security_events',
  'notifications',
  'notification_preferences',
  'user_preferences',
  'ai_provider_credentials',
  'execution_model_calls',
  'provider_models',
  'team_provider_credentials',
  'mcp_servers',
  'oauth_connections',
  'tool_call_logs',
  'ledger_accounts',
  'ledger_transactions',
  'ledger_entries',
  'holds',
  'price_quotes',
  'entitlements',
]

test('all 21 ordered SQL migration files exist and define every required table', async () => {
  const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()
  assert.equal(files.length, 21)

  const contents = await Promise.all(
    files.map((f) => fs.readFile(path.join(MIGRATIONS_DIR, f), 'utf8'))
  )
  const combinedSql = contents.join('\n')

  for (const table of REQUIRED_TABLES) {
    const pattern = new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i')
    assert.ok(pattern.test(combinedSql), `Missing table definition for ${table}`)
  }
})

test('financial and audit migrations enforce ON DELETE RESTRICT', async () => {
  const paymentsSql = await fs.readFile(
    path.join(MIGRATIONS_DIR, '0008_payments_and_cardano.sql'),
    'utf8'
  )
  assert.ok(paymentsSql.includes('ON DELETE RESTRICT'))
  assert.ok(!paymentsSql.includes('ON DELETE CASCADE'))

  const securitySql = await fs.readFile(
    path.join(MIGRATIONS_DIR, '0010_security_and_notifications.sql'),
    'utf8'
  )
  assert.ok(securitySql.includes('REFERENCES users(id) ON DELETE RESTRICT'))
})

test('development seed uses fictional example.invalid identity and placeholder hash', async () => {
  const seedSql = await fs.readFile(SEED_PATH, 'utf8')
  assert.ok(seedSql.includes('@example.invalid'))
  assert.ok(seedSql.includes('DEMO_HASH_PLACEHOLDER'))
})
