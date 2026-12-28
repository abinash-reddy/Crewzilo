import { createDomainModule, type DomainModule } from './moduleFactory.js'

export const backendModules: DomainModule[] = [
  createDomainModule('/auth', {
    module: 'auth',
    tablePlaceholder: 'auth_sessions',
    endpoints: ['POST /api/v1/auth/login', 'POST /api/v1/auth/register', 'GET /api/v1/auth/me'],
  }),
  createDomainModule('/users', {
    module: 'users',
    tablePlaceholder: 'users',
    endpoints: ['GET /api/v1/users', 'GET /api/v1/users/:id', 'PATCH /api/v1/users/:id'],
  }),
  createDomainModule('/teams', {
    module: 'teams',
    tablePlaceholder: 'teams',
    endpoints: ['GET /api/v1/teams', 'POST /api/v1/teams/invitations'],
  }),
  createDomainModule('/workspaces', {
    module: 'workspaces',
    tablePlaceholder: 'workspaces',
    endpoints: ['GET /api/v1/workspaces', 'POST /api/v1/workspaces'],
  }),
  createDomainModule('/agents', {
    module: 'agents',
    tablePlaceholder: 'agents',
    endpoints: ['GET /api/v1/agents', 'POST /api/v1/agents', 'GET /api/v1/agents/:id'],
  }),
  createDomainModule('/agent-versions', {
    module: 'agent-versions',
    tablePlaceholder: 'agent_versions',
    endpoints: ['GET /api/v1/agent-versions', 'POST /api/v1/agent-versions'],
  }),
  // Implemented in modules/executions (mounted directly; listed for the inventory).
  createDomainModule('/executions', {
    module: 'executions',
    tablePlaceholder: 'executions',
    endpoints: ['GET /api/v1/executions', 'POST /api/v1/executions', 'POST /api/v1/executions/:id/cancel'],
  }),
  createDomainModule('/workflows', {
    module: 'workflows',
    tablePlaceholder: 'workflows',
    endpoints: ['GET /api/v1/workflows', 'POST /api/v1/workflows'],
  }),
  createDomainModule('/analytics', {
    module: 'analytics',
    tablePlaceholder: 'analytics_events',
    endpoints: ['GET /api/v1/analytics', 'GET /api/v1/analytics/status'],
  }),
  createDomainModule('/earnings', {
    module: 'earnings',
    tablePlaceholder: 'developer_earnings',
    endpoints: ['GET /api/v1/earnings', 'GET /api/v1/earnings/status'],
  }),
  createDomainModule('/wallet', {
    module: 'wallet',
    tablePlaceholder: 'wallets',
    endpoints: ['GET /api/v1/wallet', 'POST /api/v1/wallet/payouts'],
  }),
  createDomainModule('/transactions', {
    module: 'transactions',
    tablePlaceholder: 'transactions',
    endpoints: ['GET /api/v1/transactions', 'GET /api/v1/transactions/:id'],
  }),
  createDomainModule('/payments', {
    module: 'payments',
    tablePlaceholder: 'c402_payments',
    endpoints: ['GET /api/v1/payments', 'POST /api/v1/payments/c402'],
  }),
  createDomainModule('/api-keys', {
    module: 'api-keys',
    tablePlaceholder: 'api_keys',
    endpoints: ['GET /api/v1/api-keys', 'POST /api/v1/api-keys'],
  }),
  createDomainModule('/integrations', {
    module: 'integrations',
    tablePlaceholder: 'integrations',
    endpoints: ['GET /api/v1/integrations', 'POST /api/v1/integrations/:id/connect'],
  }),
  createDomainModule('/notifications', {
    module: 'notifications',
    tablePlaceholder: 'notifications',
    endpoints: ['GET /api/v1/notifications', 'PATCH /api/v1/notifications/:id/read'],
  }),
  createDomainModule('/security', {
    module: 'security',
    tablePlaceholder: 'security_audit_logs',
    endpoints: ['GET /api/v1/security', 'GET /api/v1/security/status'],
  }),
  createDomainModule('/deployments', {
    module: 'deployments',
    tablePlaceholder: 'deployments',
    endpoints: ['GET /api/v1/deployments', 'POST /api/v1/deployments'],
  }),
  createDomainModule('/monitoring', {
    module: 'monitoring',
    tablePlaceholder: 'execution_logs',
    endpoints: ['GET /api/v1/monitoring', 'GET /api/v1/monitoring/status'],
  }),
  createDomainModule('/billing', {
    module: 'billing',
    tablePlaceholder: 'subscriptions',
    endpoints: ['GET /api/v1/billing', 'GET /api/v1/billing/plans'],
  }),
]
