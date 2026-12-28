import { dbPool } from '../config/database.js'
import { logger } from '../config/logger.js'

export interface AuditLogInput {
  actorUserId?: string | null
  teamId?: string | null
  action: string
  resourceType: string
  resourceId?: string | null
  ipAddress?: string | null
  metadata?: Record<string, unknown>
}

export interface SecurityEventInput {
  userId?: string | null
  eventType: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  sourceIp?: string | null
  details?: Record<string, unknown>
}

/**
 * Records security and audit events into PostgreSQL without logging secrets.
 */
export class AuditService {
  public async logAudit(input: AuditLogInput): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO audit_logs (
          actor_user_id, team_id, action, resource_type, resource_id, ip_address, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          input.actorUserId ?? null,
          input.teamId ?? null,
          input.action,
          input.resourceType,
          input.resourceId ?? null,
          input.ipAddress ?? null,
          JSON.stringify(input.metadata ?? {}),
        ]
      )
    } catch (err) {
      logger.warn({ err, action: input.action }, 'Failed to persist audit log')
    }
  }

  public async logSecurityEvent(input: SecurityEventInput): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO security_events (
          user_id, event_type, severity, source_ip, details
        ) VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          input.userId ?? null,
          input.eventType,
          input.severity,
          input.sourceIp ?? null,
          JSON.stringify(input.details ?? {}),
        ]
      )
    } catch (err) {
      logger.warn({ err, eventType: input.eventType }, 'Failed to persist security event')
    }
  }
}

export const auditService = new AuditService()
