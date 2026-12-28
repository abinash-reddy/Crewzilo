import { Router } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { workspacesController } from './workspaces.controller.js'
import {
  addWorkspaceMemberBodySchema,
  createWorkspaceBodySchema,
  updateWorkspaceBodySchema,
  updateWorkspaceMemberBodySchema,
  workspaceIdParamsSchema,
  workspaceMemberParamsSchema,
  workspacesListQuerySchema,
} from './workspaces.validator.js'

export const workspacesRouter = Router()

workspacesRouter.use(requireAuth, requireActiveAccount)

workspacesRouter.post(
  '/',
  validateRequest({ body: createWorkspaceBodySchema }),
  workspacesController.create
)

workspacesRouter.get(
  '/',
  validateRequest({ query: workspacesListQuerySchema }),
  workspacesController.list
)

workspacesRouter.get(
  '/:workspaceId',
  validateRequest({ params: workspaceIdParamsSchema }),
  workspacesController.getById
)

workspacesRouter.patch(
  '/:workspaceId',
  validateRequest({ params: workspaceIdParamsSchema, body: updateWorkspaceBodySchema }),
  workspacesController.update
)

workspacesRouter.delete(
  '/:workspaceId',
  validateRequest({ params: workspaceIdParamsSchema }),
  workspacesController.remove
)

workspacesRouter.get(
  '/:workspaceId/members',
  validateRequest({ params: workspaceIdParamsSchema }),
  workspacesController.listMembers
)

workspacesRouter.post(
  '/:workspaceId/members',
  validateRequest({
    params: workspaceIdParamsSchema,
    body: addWorkspaceMemberBodySchema,
  }),
  workspacesController.assignMember
)

workspacesRouter.patch(
  '/:workspaceId/members/:memberId',
  validateRequest({
    params: workspaceMemberParamsSchema,
    body: updateWorkspaceMemberBodySchema,
  }),
  workspacesController.updateMember
)

workspacesRouter.delete(
  '/:workspaceId/members/:memberId',
  validateRequest({ params: workspaceMemberParamsSchema }),
  workspacesController.removeMember
)
