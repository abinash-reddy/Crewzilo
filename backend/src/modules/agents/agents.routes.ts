import { Router } from 'express'
import { optionalAuth, requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { agentsController as c } from './agents.controller.js'
import {
  agentIdParamsSchema as agentParams,
  createAgentBodySchema,
  createReviewBodySchema,
  createVersionBodySchema,
  duplicateAgentBodySchema,
  favoritesQuerySchema,
  historyQuerySchema,
  listAgentsQuerySchema,
  marketplaceQuerySchema,
  notesBodySchema,
  publishAgentBodySchema,
  reviewParamsSchema as reviewParams,
  reviewsQuerySchema,
  rollbackBodySchema,
  updateAgentBodySchema,
  updateReviewBodySchema,
  updateToolsBodySchema,
  updateVersionBodySchema,
  versionParamsSchema as versionParams,
} from './agents.validator.js'

/** Private agent management: always authenticated, authorization per agent. */
export const agentsRouter = Router()
agentsRouter.use(requireAuth, requireActiveAccount)

agentsRouter.get('/categories', c.categories)
agentsRouter.get('/', validateRequest({ query: listAgentsQuerySchema }), c.list)
agentsRouter.post('/', validateRequest({ body: createAgentBodySchema }), c.create)

agentsRouter.get('/:agentId', validateRequest({ params: agentParams }), c.get)
agentsRouter.patch('/:agentId', validateRequest({ params: agentParams, body: updateAgentBodySchema }), c.update)
agentsRouter.delete('/:agentId', validateRequest({ params: agentParams }), c.remove)
agentsRouter.post('/:agentId/archive', validateRequest({ params: agentParams, body: notesBodySchema.optional() }), c.archive)
agentsRouter.post('/:agentId/duplicate', validateRequest({ params: agentParams, body: duplicateAgentBodySchema.optional() }), c.duplicate)

agentsRouter.get('/:agentId/tools', validateRequest({ params: agentParams }), c.getTools)
agentsRouter.put('/:agentId/tools', validateRequest({ params: agentParams, body: updateToolsBodySchema }), c.replaceTools)

agentsRouter.post('/:agentId/publish', validateRequest({ params: agentParams, body: publishAgentBodySchema.optional() }), c.publish)
agentsRouter.post('/:agentId/unpublish', validateRequest({ params: agentParams, body: notesBodySchema.optional() }), c.unpublish)
agentsRouter.get('/:agentId/publishing-history', validateRequest({ params: agentParams, query: historyQuerySchema }), c.publishingHistory)

agentsRouter.get('/:agentId/versions', validateRequest({ params: agentParams, query: historyQuerySchema }), c.listVersions)
agentsRouter.post('/:agentId/versions', validateRequest({ params: agentParams, body: createVersionBodySchema }), c.createVersion)
agentsRouter.get('/:agentId/versions/:versionId', validateRequest({ params: versionParams }), c.getVersion)
agentsRouter.patch('/:agentId/versions/:versionId', validateRequest({ params: versionParams, body: updateVersionBodySchema }), c.updateVersion)
agentsRouter.post('/:agentId/versions/:versionId/publish', validateRequest({ params: versionParams, body: notesBodySchema.optional() }), c.publishVersion)
agentsRouter.post('/:agentId/versions/:versionId/rollback', validateRequest({ params: versionParams, body: rollbackBodySchema.optional() }), c.rollbackVersion)

agentsRouter.get('/:agentId/reviews', validateRequest({ params: agentParams, query: reviewsQuerySchema }), c.listReviews)
agentsRouter.post('/:agentId/reviews', validateRequest({ params: agentParams, body: createReviewBodySchema }), c.createReview)
agentsRouter.patch('/:agentId/reviews/:reviewId', validateRequest({ params: reviewParams, body: updateReviewBodySchema }), c.updateReview)
agentsRouter.delete('/:agentId/reviews/:reviewId', validateRequest({ params: reviewParams }), c.deleteReview)

agentsRouter.post('/:agentId/favorite', validateRequest({ params: agentParams }), c.addFavorite)
agentsRouter.delete('/:agentId/favorite', validateRequest({ params: agentParams }), c.removeFavorite)

/**
 * Public discovery: no sign-in needed. Only published public agents are ever
 * returned; a valid token only adds `isFavorite` to the detail response.
 */
export const marketplaceRouter = Router()
marketplaceRouter.use(optionalAuth)

marketplaceRouter.get('/agents', validateRequest({ query: marketplaceQuerySchema }), c.marketplaceList)
marketplaceRouter.get('/categories', c.marketplaceCategories)
marketplaceRouter.get('/agents/:agentId', validateRequest({ params: agentParams }), c.marketplaceDetail)
marketplaceRouter.get(
  '/agents/:agentId/reviews',
  validateRequest({ params: agentParams, query: reviewsQuerySchema }),
  c.listReviews
)

/** Mounted on the users router: GET /users/me/favorites. */
export const myFavoritesHandler = [validateRequest({ query: favoritesQuerySchema }), c.listMyFavorites]
