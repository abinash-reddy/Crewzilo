import { Router } from 'express'
import {
  requireActiveAccount,
  requireAuth,
  requirePermission,
} from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { myFavoritesHandler } from '../agents/agents.routes.js'
import { usersController } from './users.controller.js'
import {
  adminUpdateUserBodySchema,
  updateMeBodySchema,
  userIdParamsSchema,
  usersListQuerySchema,
} from './users.validator.js'

export const usersRouter = Router()

usersRouter.use(requireAuth, requireActiveAccount)

usersRouter.get(
  '/',
  requirePermission('team:manage'),
  validateRequest({ query: usersListQuerySchema }),
  usersController.list
)

usersRouter.get('/me', usersController.getMe)

// Favourites are always the caller's own; there is no route for other users'.
usersRouter.get('/me/favorites', ...myFavoritesHandler)

usersRouter.patch(
  '/me',
  validateRequest({ body: updateMeBodySchema }),
  usersController.updateMe
)

usersRouter.get(
  '/:id',
  validateRequest({ params: userIdParamsSchema }),
  usersController.getById
)

usersRouter.patch(
  '/:id',
  requirePermission('team:manage'),
  validateRequest({ params: userIdParamsSchema, body: adminUpdateUserBodySchema }),
  usersController.adminUpdate
)

usersRouter.get(
  '/:id/activity',
  validateRequest({ params: userIdParamsSchema }),
  usersController.getActivity
)
