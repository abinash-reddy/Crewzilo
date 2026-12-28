import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const idParamsSchema = z.object({ id: z.string().uuid() })

export const notificationsRouter = Router()
notificationsRouter.use(requireAuth, requireActiveAccount)

notificationsRouter.get(
  '/',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.user!.id]
    )
    const unreadRes = await dbPool.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [req.user!.id]
    )
    sendSuccess(res, {
      notifications: rows.rows,
      unreadCount: Number(unreadRes.rows[0]?.count ?? '0'),
    })
  })
)

notificationsRouter.patch(
  '/:id/read',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const updated = await dbPool.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id, is_read`,
      [String(req.params.id), req.user!.id]
    )
    if (!updated.rows[0]) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND')
    sendSuccess(res, { notification: updated.rows[0] })
  })
)

notificationsRouter.post(
  '/read-all',
  handle(async (req, res) => {
    await dbPool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [
      req.user!.id,
    ])
    sendSuccess(res, { ok: true })
  })
)
