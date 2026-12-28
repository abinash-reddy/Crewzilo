import { z } from 'zod'
import { listQuerySchema } from '../../validators/common.validator.js'

export const workspaceIdParamsSchema = z.object({
  workspaceId: z.string().uuid('Invalid workspace ID'),
})

export const workspaceMemberParamsSchema = z.object({
  workspaceId: z.string().uuid('Invalid workspace ID'),
  memberId: z.string().uuid('Invalid member ID'),
})

export const createWorkspaceBodySchema = z.object({
  teamId: z.string().uuid('Valid teamId is required'),
  name: z.string().trim().min(2, 'Workspace name is required').max(120),
  description: z.string().trim().max(500).optional(),
})

export const updateWorkspaceBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  setAsDefault: z.boolean().optional(),
})

export const addWorkspaceMemberBodySchema = z.object({
  userId: z.string().uuid('Valid userId is required'),
  role: z.enum(['Owner', 'Admin', 'Developer', 'Collaborator', 'Viewer']).default('Developer'),
})

export const updateWorkspaceMemberBodySchema = z.object({
  role: z.enum(['Owner', 'Admin', 'Developer', 'Collaborator', 'Viewer']),
})

export const workspacesListQuerySchema = listQuerySchema.extend({
  teamId: z.string().uuid().optional(),
})
