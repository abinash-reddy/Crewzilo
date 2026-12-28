import { Router } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { listQuerySchema } from '../../validators/common.validator.js'
import { teamsController } from './teams.controller.js'
import {
  createInvitationBodySchema,
  createTeamBodySchema,
  membersListQuerySchema,
  teamIdParamsSchema,
  teamMemberParamsSchema,
  updateMemberBodySchema,
  updateTeamBodySchema,
} from './teams.validator.js'

export const teamsRouter = Router()

teamsRouter.use(requireAuth, requireActiveAccount)

teamsRouter.post(
  '/',
  validateRequest({ body: createTeamBodySchema }),
  teamsController.createTeam
)

teamsRouter.get(
  '/',
  validateRequest({ query: listQuerySchema }),
  teamsController.listTeams
)

teamsRouter.get(
  '/:teamId',
  validateRequest({ params: teamIdParamsSchema }),
  teamsController.getTeam
)

teamsRouter.patch(
  '/:teamId',
  validateRequest({ params: teamIdParamsSchema, body: updateTeamBodySchema }),
  teamsController.updateTeam
)

teamsRouter.delete(
  '/:teamId',
  validateRequest({ params: teamIdParamsSchema }),
  teamsController.deleteTeam
)

teamsRouter.get(
  '/:teamId/members',
  validateRequest({ params: teamIdParamsSchema, query: membersListQuerySchema }),
  teamsController.listMembers
)

// Kept for compatibility: always answers 403 INVITATION_REQUIRED (after the
// team-authority check). Members join only by accepting an invitation.
teamsRouter.post(
  '/:teamId/members',
  validateRequest({ params: teamIdParamsSchema }),
  teamsController.addMember
)

teamsRouter.patch(
  '/:teamId/members/:memberId',
  validateRequest({ params: teamMemberParamsSchema, body: updateMemberBodySchema }),
  teamsController.updateMember
)

teamsRouter.delete(
  '/:teamId/members/:memberId',
  validateRequest({ params: teamMemberParamsSchema }),
  teamsController.removeMember
)

teamsRouter.post(
  '/:teamId/invitations',
  validateRequest({ params: teamIdParamsSchema, body: createInvitationBodySchema }),
  teamsController.createInvitation
)

teamsRouter.get(
  '/:teamId/invitations',
  validateRequest({ params: teamIdParamsSchema }),
  teamsController.listInvitations
)
