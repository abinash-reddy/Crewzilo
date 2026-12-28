import { dbPool } from '../config/database.js'
import { logger } from '../config/logger.js'

export interface CreateNotificationInput {
  userId: string
  category: string
  priority?: 'low' | 'normal' | 'high' | 'urgent'
  title: string
  body: string
  entityType?: string
  entityId?: string
}

export class NotificationService {
  public async create(input: CreateNotificationInput): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO notifications (
          user_id, category, priority, title, body, entity_type, entity_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          input.userId,
          input.category,
          input.priority ?? 'normal',
          input.title,
          input.body,
          input.entityType ?? null,
          input.entityId ?? null,
        ]
      )
    } catch (err) {
      logger.warn({ err, title: input.title }, 'Failed to persist notification')
    }
  }
}

export const notificationService = new NotificationService()
