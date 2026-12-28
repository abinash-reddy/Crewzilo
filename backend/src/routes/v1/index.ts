import { Router, type Request, type Response } from 'express'
import { checkDatabaseHealth } from '../../config/database.js'
import { checkRedisHealth } from '../../config/redis.js'
import {
  requireActiveAccount,
  requireAuth,
  requirePermission,
} from '../../middleware/auth.middleware.js'
import { adminRouter } from '../../modules/admin/admin.routes.js'
import { advisorRouter } from '../../modules/advisor/advisor.routes.js'
import { agentsRouter, marketplaceRouter } from '../../modules/agents/agents.routes.js'
import { aiRouter } from '../../modules/ai/ai.routes.js'
import { apiKeysRouter } from '../../modules/api-keys/apiKeys.routes.js'
import { authRouter } from '../../modules/auth/auth.routes.js'
import { c402Router, receiptsRouter } from '../../modules/c402/c402.routes.js'
import { cardanoRouter } from '../../modules/cardano/cardano.routes.js'
import { getQueueHealth } from '../../modules/executions/executions.health.js'
import { executionsRouter } from '../../modules/executions/executions.routes.js'
import { integrationsRouter } from '../../modules/integrations/integrations.routes.js'
import { notificationsRouter } from '../../modules/notifications/notifications.routes.js'
import { razorpayRouter } from '../../modules/payments/razorpay.routes.js'
import { payoutsRouter } from '../../modules/payouts/payouts.routes.js'
import {
  analyticsRouter,
  billingRouter,
  earningsRouter,
  transactionsRouter,
} from '../../modules/platform/finance.routes.js'
import {
  deploymentsRouter,
  monitoringRouter,
  securityRouter,
} from '../../modules/platform/ops.routes.js'
import { publicRouter } from '../../modules/public/public.routes.js'
import { backendModules } from '../../modules/registry.js'
import { cardanoIntegrationService } from '../../modules/cardano/cardano.service.js'
import { invitationsRouter } from '../../modules/teams/invitations.routes.js'
import { teamsRouter } from '../../modules/teams/teams.routes.js'
import { usersRouter } from '../../modules/users/users.routes.js'
import { walletRouter } from '../../modules/wallet/wallet.routes.js'
import { workflowsRouter } from '../../modules/workflows/workflows.routes.js'
import { workspacesRouter } from '../../modules/workspaces/workspaces.routes.js'
import { aiEngineClient } from '../../services/aiEngineClient.service.js'
import { sendSuccess } from '../../utils/apiResponse.js'

export const v1Router = Router()

v1Router.get('/health', async (_req: Request, res: Response) => {
  const [database, redis, aiEngine, queue] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
    aiEngineClient.checkHealth(),
    getQueueHealth().catch(() => null),
  ])

  const cardanoStatus = cardanoIntegrationService.getStatus()
  const llmConfigured = Boolean(
    process.env.GEMINI_API_KEY ||
      aiEngine.status === 'connected'
  )

  sendSuccess(res, {
    service: 'agentforge-backend',
    version: 'v1',
    uptimeSeconds: Math.round(process.uptime()),
    // Flat Upgrade Spec v2 health fields (RUN-1, C402-2)
    api: 'online',
    db: database.status === 'connected' ? 'online' : 'offline',
    queue: queue?.status === 'up' ? 'online' : 'offline',
    worker: queue?.status === 'up' ? 'online' : 'offline',
    llm: llmConfigured ? 'configured' : 'missing',
    cardano: cardanoStatus.liveTransactionsEnabled ? 'live' : 'simulation',
    dependencies: {
      database,
      redis,
      aiEngine,
      // Status only: platform-wide counts stay server-side (npm run queue:status).
      executionQueue: queue
        ? { status: queue.status, reason: queue.reason }
        : { status: 'down', reason: 'Queue health could not be read from the database.' },
      cardano: cardanoStatus,
    },
  })
})

// Implemented Domain Modules
v1Router.use('/public', publicRouter)
v1Router.use('/config', publicRouter)
v1Router.use('/auth', authRouter)
v1Router.use('/users', usersRouter)
v1Router.use('/teams', teamsRouter)
v1Router.use('/invitations', invitationsRouter)
v1Router.use('/workspaces', workspacesRouter)
v1Router.use('/agents', agentsRouter)
v1Router.use('/marketplace', marketplaceRouter)
v1Router.use('/advisor', advisorRouter)
v1Router.use('/executions', executionsRouter)
v1Router.use('/ai', aiRouter)
v1Router.use('/admin', adminRouter)
v1Router.use('/workflows', workflowsRouter)
v1Router.use('/api-keys', apiKeysRouter)
v1Router.use('/integrations', integrationsRouter)
v1Router.use('/wallet', walletRouter)
v1Router.use('/payments', razorpayRouter)
v1Router.use('/cardano', cardanoRouter)
v1Router.use('/c402', c402Router)
v1Router.use('/receipts', receiptsRouter)
v1Router.use('/payouts', payoutsRouter)
v1Router.use('/notifications', notificationsRouter)
v1Router.use('/analytics', analyticsRouter)
v1Router.use('/earnings', earningsRouter)
v1Router.use('/transactions', transactionsRouter)
v1Router.use('/billing', billingRouter)
v1Router.use('/security', securityRouter)
v1Router.use('/deployments', deploymentsRouter)
v1Router.use('/monitoring', monitoringRouter)

// '/agent-versions' is superseded by /agents/:agentId/versions and is no longer
// mounted, so its scaffold cannot answer with placeholder data.
const IMPLEMENTED_PREFIXES = new Set([
  '/auth',
  '/users',
  '/teams',
  '/workspaces',
  '/agents',
  '/agent-versions',
  '/executions',
  '/ai',
  '/workflows',
  '/api-keys',
  '/integrations',
  '/wallet',
  '/payments',
  '/notifications',
  '/analytics',
  '/earnings',
  '/transactions',
  '/billing',
  '/security',
  '/deployments',
  '/monitoring',
])

// Sensitive scaffold routes protected by RBAC permissions
const PROTECTED_PERMISSIONS: Record<string, string[]> = {
  '/wallet': ['wallet:manage'],
  '/api-keys': ['api_keys:manage'],
  '/security': ['security:manage'],
  '/billing': ['billing:manage'],
  '/deployments': ['agents:publish'],
}

for (const mod of backendModules) {
  if (IMPLEMENTED_PREFIXES.has(mod.routePath)) continue
  const requiredPerms = PROTECTED_PERMISSIONS[mod.routePath]
  if (requiredPerms) {
    v1Router.use(
      mod.routePath,
      requireAuth,
      requireActiveAccount,
      requirePermission(...requiredPerms),
      mod.router
    )
  } else {
    v1Router.use(mod.routePath, mod.router)
  }
}
