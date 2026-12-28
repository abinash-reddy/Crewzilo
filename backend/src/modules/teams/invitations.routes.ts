import { Router } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { teamsController } from './teams.controller.js'
import {
  acceptRejectInvitationBodySchema,
  invitationIdParamsSchema,
} from './teams.validator.js'

export const invitationsRouter = Router()

invitationsRouter.use(requireAuth, requireActiveAccount)

invitationsRouter.post(
  '/:invitationId/accept',
  validateRequest({ params: invitationIdParamsSchema, body: acceptRejectInvitationBodySchema }),
  teamsController.acceptInvitation
)

invitationsRouter.post(
  '/:invitationId/reject',
  validateRequest({ params: invitationIdParamsSchema, body: acceptRejectInvitationBodySchema }),
  teamsController.rejectInvitation
)

invitationsRouter.post(
  '/:invitationId/resend',
  validateRequest({ params: invitationIdParamsSchema }),
  teamsController.resendInvitation
)

invitationsRouter.delete(
  '/:invitationId',
  validateRequest({ params: invitationIdParamsSchema }),
  teamsController.cancelInvitation
)
