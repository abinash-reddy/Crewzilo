import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { sendPaginated, sendSuccess } from '../../utils/apiResponse.js'
import { agentsService } from './agents.service.js'
import {
  favoritesQuerySchema,
  historyQuerySchema,
  listAgentsQuerySchema,
  marketplaceQuerySchema,
  reviewsQuerySchema,
} from './agents.validator.js'
import { engagementService } from './engagement.service.js'
import { versionsService } from './versions.service.js'

/** Express 4 does not forward rejected promises; route them to next(). */
const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const agentId = (req: Request) => String(req.params.agentId)
const versionId = (req: Request) => String(req.params.versionId)
const reviewId = (req: Request) => String(req.params.reviewId)
const userId = (req: Request) => req.user!.id
const viewerId = (req: Request) => req.user?.id ?? null

export const agentsController = {
  categories: handle(async (_req, res) => {
    sendSuccess(res, { categories: await agentsService.listCategories() })
  }),

  list: handle(async (req, res) => {
    const result = await agentsService.list(userId(req), listAgentsQuerySchema.parse(req.query))
    sendPaginated(res, result.items, result.meta)
  }),

  create: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.create(userId(req), req.body) }, 201, 'Agent created')
  }),

  get: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.get(agentId(req), userId(req)) })
  }),

  update: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.update(agentId(req), userId(req), req.body) }, 200, 'Agent updated')
  }),

  remove: handle(async (req, res) => {
    sendSuccess(res, await agentsService.delete(agentId(req), userId(req)), 200, 'Agent deleted')
  }),

  archive: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.archive(agentId(req), userId(req), req.body?.notes) }, 200, 'Agent archived')
  }),

  duplicate: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.duplicate(agentId(req), userId(req), req.body ?? {}) }, 201, 'Agent duplicated')
  }),

  getTools: handle(async (req, res) => {
    sendSuccess(res, { tools: await agentsService.getTools(agentId(req), userId(req)) })
  }),

  replaceTools: handle(async (req, res) => {
    sendSuccess(res, { tools: await agentsService.replaceTools(agentId(req), userId(req), req.body) }, 200, 'Tools updated')
  }),

  publish: handle(async (req, res) => {
    sendSuccess(
      res,
      { agent: await agentsService.publish(agentId(req), userId(req), req.body ?? {}) },
      200,
      'Agent published. Publishing lists the agent; it does not deploy or run it.'
    )
  }),

  unpublish: handle(async (req, res) => {
    sendSuccess(res, { agent: await agentsService.unpublish(agentId(req), userId(req), req.body?.notes) }, 200, 'Agent unpublished')
  }),

  publishingHistory: handle(async (req, res) => {
    const q = historyQuerySchema.parse(req.query)
    const result = await agentsService.publishingHistory(agentId(req), userId(req), q.page, q.limit)
    res.status(200).json({
      success: true,
      data: { status: result.status, currentVersionId: result.currentVersionId, records: result.items },
      meta: result.meta,
      timestamp: new Date().toISOString(),
    })
  }),

  // Versions ---------------------------------------------------------------

  listVersions: handle(async (req, res) => {
    const q = historyQuerySchema.parse(req.query)
    const result = await versionsService.list(agentId(req), userId(req), q.page, q.limit)
    sendPaginated(res, result.items, result.meta)
  }),

  createVersion: handle(async (req, res) => {
    sendSuccess(res, { version: await versionsService.create(agentId(req), userId(req), req.body) }, 201, 'Version created')
  }),

  getVersion: handle(async (req, res) => {
    sendSuccess(res, { version: await versionsService.get(agentId(req), versionId(req), userId(req)) })
  }),

  updateVersion: handle(async (req, res) => {
    sendSuccess(res, { version: await versionsService.update(agentId(req), versionId(req), userId(req), req.body) }, 200, 'Version updated')
  }),

  publishVersion: handle(async (req, res) => {
    sendSuccess(
      res,
      { version: await versionsService.publish(agentId(req), versionId(req), userId(req), req.body?.notes) },
      200,
      'Version published as the current release'
    )
  }),

  rollbackVersion: handle(async (req, res) => {
    sendSuccess(
      res,
      { version: await versionsService.rollback(agentId(req), versionId(req), userId(req), req.body ?? {}) },
      201,
      'Rollback created a new current version'
    )
  }),

  // Reviews & favourites ---------------------------------------------------

  listReviews: handle(async (req, res) => {
    const result = await engagementService.listReviews(agentId(req), viewerId(req), reviewsQuerySchema.parse(req.query))
    sendPaginated(res, result.items, result.meta)
  }),

  createReview: handle(async (req, res) => {
    const result = await engagementService.createReview(
      agentId(req),
      { id: userId(req), emailVerified: req.user!.emailVerified },
      req.body
    )
    sendSuccess(res, result, 201, 'Review posted')
  }),

  updateReview: handle(async (req, res) => {
    sendSuccess(res, await engagementService.updateReview(agentId(req), reviewId(req), userId(req), req.body), 200, 'Review updated')
  }),

  deleteReview: handle(async (req, res) => {
    sendSuccess(res, await engagementService.deleteReview(agentId(req), reviewId(req), userId(req)), 200, 'Review deleted')
  }),

  addFavorite: handle(async (req, res) => {
    const result = await engagementService.addFavorite(agentId(req), userId(req))
    sendSuccess(res, result, result.created ? 201 : 200)
  }),

  removeFavorite: handle(async (req, res) => {
    sendSuccess(res, await engagementService.removeFavorite(agentId(req), userId(req)))
  }),

  listMyFavorites: handle(async (req, res) => {
    const q = favoritesQuerySchema.parse(req.query)
    const result = await engagementService.listFavorites(userId(req), q.page, q.limit)
    sendPaginated(res, result.items, result.meta)
  }),

  // Marketplace ------------------------------------------------------------

  marketplaceList: handle(async (req, res) => {
    const result = await engagementService.listMarketplace(marketplaceQuerySchema.parse(req.query))
    sendPaginated(res, result.items, result.meta)
  }),

  marketplaceCategories: handle(async (_req, res) => {
    sendSuccess(res, { categories: await engagementService.marketplaceCategories() })
  }),

  marketplaceDetail: handle(async (req, res) => {
    sendSuccess(res, { agent: await engagementService.marketplaceDetail(agentId(req), viewerId(req)) })
  }),
}
