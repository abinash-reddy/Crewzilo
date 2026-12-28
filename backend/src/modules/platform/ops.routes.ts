import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth, requirePermission } from '../../middleware/auth.middleware.js'
import { sendSuccess } from '../../utils/apiResponse.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

// ------------------------------------------------------------------ /security
export const securityRouter = Router()
securityRouter.use(requireAuth, requireActiveAccount, requirePermission('security:manage'))

securityRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const [eventsRes, sessionsRes, keysRes] = await Promise.all([
      dbPool.query(
        `SELECT id, event_type, severity, source_ip, details, created_at
         FROM security_events
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [uid]
      ),
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM user_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > (NOW() AT TIME ZONE 'UTC')`,
        [uid]
      ),
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM api_keys WHERE user_id = $1 AND status = 'active'`,
        [uid]
      ),
    ])
    sendSuccess(res, {
      activeSessions: Number(sessionsRes.rows[0]?.count ?? '0'),
      activeApiKeys: Number(keysRes.rows[0]?.count ?? '0'),
      recentEvents: eventsRes.rows,
    })
  })
)

// --------------------------------------------------------------- /deployments
export const deploymentsRouter = Router()
deploymentsRouter.use(requireAuth, requireActiveAccount, requirePermission('agents:publish'))

deploymentsRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const rows = await dbPool.query(
      `SELECT a.id, a.name, a.slug, a.status, a.visibility, a.updated_at,
              v.id AS version_id, v.version_number, v.status AS version_status
       FROM agents a
       LEFT JOIN agent_versions v ON v.id = a.current_published_version_id
       WHERE a.owner_id = $1
       ORDER BY a.updated_at DESC
       LIMIT 50`,
      [uid]
    )
    sendSuccess(res, { deployments: rows.rows })
  })
)

// ---------------------------------------------------------------- /monitoring
export const monitoringRouter = Router()
monitoringRouter.use(requireAuth, requireActiveAccount)

monitoringRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const [activeRes, recentRes, toolLogsRes] = await Promise.all([
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM executions WHERE user_id = $1 AND status IN ('queued', 'running')`,
        [uid]
      ),
      dbPool.query(
        `SELECT id, agent_id, status, duration_ms, error_code, created_at, completed_at
         FROM executions
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [uid]
      ),
      dbPool.query(
        `SELECT id, tool_key, status, duration_ms, error_code, created_at
         FROM tool_call_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [uid]
      ),
    ])
    sendSuccess(res, {
      activeExecutions: Number(activeRes.rows[0]?.count ?? '0'),
      recentExecutions: recentRes.rows,
      recentToolLogs: toolLogsRes.rows,
    })
  })
)
