import { z } from 'zod'
import { listQuerySchema } from '../../validators/common.validator.js'

export const teamIdParamsSchema = z.object({
  teamId: z.string().uuid('Invalid team ID'),
})

export const teamMemberParamsSchema = z.object({
  teamId: z.string().uuid('Invalid team ID'),
  memberId: z.string().uuid('Invalid member ID'),
})

export const invitationIdParamsSchema = z.object({
  invitationId: z.string().uuid('Invalid invitation ID'),
})

export const createTeamBodySchema = z.object({
  name: z.string().trim().min(2, 'Team name is required').max(120),
  description: z.string().trim().max(500).optional(),
})

export const updateTeamBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
})

export const updateMemberBodySchema = z.object({
  role: z.enum(['Owner', 'Admin', 'Developer', 'Collaborator', 'Viewer']).optional(),
  membershipStatus: z.enum(['active', 'pending', 'suspended']).optional(),
})

export const membersListQuerySchema = listQuerySchema.extend({
  role: z.enum(['Owner', 'Admin', 'Developer', 'Collaborator', 'Viewer']).optional(),
  status: z.enum(['active', 'pending', 'suspended']).optional(),
})

export const createInvitationBodySchema = z.object({
  email: z.string().trim().email('Valid email is required').max(255),
  role: z.enum(['Admin', 'Developer', 'Collaborator', 'Viewer']).default('Developer'),
  workspaceId: z.string().uuid().optional(),
  message: z.string().trim().max(500).optional(),
})

export const acceptRejectInvitationBodySchema = z.object({
  token: z.string().trim().min(16, 'Invitation token is required'),
})
