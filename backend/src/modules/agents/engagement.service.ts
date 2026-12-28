import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { agentNotFound, loadViewableAgent } from './agents.access.js'
import { toMarketplaceAgentDto, toReviewDto, toToolDto } from './agents.dto.js'
import { agentsRepository } from './agents.repository.js'
import type { MarketplaceQuery, ReviewsQuery } from './agents.validator.js'

/**
 * Reviews, favourites and public marketplace discovery.
 *
 * Review rules: only published agents the user can see; one review per user
 * per agent (unique constraint); the agent's own maintainers (anyone who can
 * edit it) cannot review it; a verified email is required; only the author can
 * edit or delete a review. There is no platform moderator role yet, so
 * moderation is deferred rather than granted to agent owners (who have a
 * conflict of interest). Ratings are recomputed from review rows in the same
 * transaction as every review change.
 */
export class EngagementService {
  private async ratingStats(agentId: string) {
    const agent = await agentsRepository.findById(agentId)
    return {
      ratingAvg: agent && agent.review_count > 0 ? Number(agent.rating_avg) : null,
      reviewCount: agent?.review_count ?? 0,
    }
  }

  public async listReviews(agentId: string, viewerId: string | null, q: ReviewsQuery) {
    await loadViewableAgent(agentId, viewerId)
    const { rows, total } = await agentsRepository.listReviews(agentId, q.page, q.limit, q.sort)
    return {
      items: rows.map((r) => toReviewDto(r, viewerId)),
      meta: buildPaginationMeta({ page: q.page, limit: q.limit, sortBy: q.sort, sortOrder: 'desc' }, total),
    }
  }

  public async createReview(
    agentId: string,
    user: { id: string; emailVerified: boolean },
    body: { rating: number; title?: string | null; comment?: string | null }
  ) {
    const access = await loadViewableAgent(agentId, user.id)
    if (access.agent.status !== 'published') {
      throw new AppError('Only published agents can be reviewed', 409, 'AGENT_NOT_REVIEWABLE')
    }
    if (access.agent.owner_id === user.id || access.permissions.canEdit) {
      throw new AppError('You cannot review an agent you maintain', 403, 'SELF_REVIEW_FORBIDDEN')
    }
    if (!user.emailVerified) {
      throw new AppError('Verify your email address before posting reviews', 403, 'EMAIL_NOT_VERIFIED')
    }

    const reviewId = await agentsRepository.run(async (client) => {
      const id = await agentsRepository.insertReview(client, {
        agentId,
        userId: user.id,
        rating: body.rating,
        title: body.title ?? null,
        comment: body.comment ?? null,
      })
      if (!id) {
        throw new AppError('You have already reviewed this agent; edit your review instead', 409, 'REVIEW_EXISTS')
      }
      await agentsRepository.recomputeRating(client, agentId)
      return id
    })
    const review = await agentsRepository.findReview(agentId, reviewId)
    return { review: toReviewDto(review!, user.id), stats: await this.ratingStats(agentId) }
  }

  private async loadOwnReview(agentId: string, reviewId: string, userId: string) {
    await loadViewableAgent(agentId, userId)
    const review = await agentsRepository.findReview(agentId, reviewId)
    if (!review) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND')
    if (review.user_id !== userId) {
      throw new AppError('You can only change your own review', 403, 'REVIEW_FORBIDDEN')
    }
    return review
  }

  public async updateReview(
    agentId: string,
    reviewId: string,
    userId: string,
    patch: { rating?: number; title?: string | null; comment?: string | null }
  ) {
    await this.loadOwnReview(agentId, reviewId, userId)
    await agentsRepository.run(async (client) => {
      const ok = await agentsRepository.updateOwnReview(client, reviewId, userId, patch)
      if (!ok) throw new AppError('You can only change your own review', 403, 'REVIEW_FORBIDDEN')
      await agentsRepository.recomputeRating(client, agentId)
    })
    const review = await agentsRepository.findReview(agentId, reviewId)
    return { review: toReviewDto(review!, userId), stats: await this.ratingStats(agentId) }
  }

  public async deleteReview(agentId: string, reviewId: string, userId: string) {
    await this.loadOwnReview(agentId, reviewId, userId)
    await agentsRepository.run(async (client) => {
      const ok = await agentsRepository.deleteOwnReview(client, reviewId, userId)
      if (!ok) throw new AppError('You can only change your own review', 403, 'REVIEW_FORBIDDEN')
      await agentsRepository.recomputeRating(client, agentId)
    })
    return { deleted: true, stats: await this.ratingStats(agentId) }
  }

  // -------------------------------------------------------------------------
  // Favourites
  // -------------------------------------------------------------------------

  /** Idempotent: favouriting twice keeps one row (unique constraint). */
  public async addFavorite(agentId: string, userId: string) {
    const access = await loadViewableAgent(agentId, userId)
    if (access.agent.status !== 'published') {
      throw new AppError('Only published agents can be favourited', 409, 'AGENT_NOT_FAVORITABLE')
    }
    const created = await agentsRepository.addFavorite(agentId, userId)
    return { favorited: true, created }
  }

  /**
   * Removes the caller's own favourite. No visibility check: users may always
   * drop a favourite, even for an agent that has since been unpublished.
   */
  public async removeFavorite(agentId: string, userId: string) {
    const removed = await agentsRepository.removeFavorite(agentId, userId)
    return { favorited: false, removed }
  }

  public async listFavorites(userId: string, page: number, limit: number) {
    const { rows, total } = await agentsRepository.listFavorites(userId, page, limit)
    return {
      items: rows.map((r) => ({ ...toMarketplaceAgentDto(r), favoritedAt: r.favorited_at })),
      meta: buildPaginationMeta({ page, limit, sortBy: 'favoritedAt', sortOrder: 'desc' }, total),
    }
  }

  // -------------------------------------------------------------------------
  // Marketplace (public discovery)
  // -------------------------------------------------------------------------

  public async listMarketplace(q: MarketplaceQuery) {
    const { rows, total } = await agentsRepository.listMarketplace(q)
    return {
      items: rows.map(toMarketplaceAgentDto),
      meta: buildPaginationMeta({ page: q.page, limit: q.limit, sortBy: q.sort, sortOrder: 'desc' }, total),
    }
  }

  public async marketplaceCategories() {
    const rows = await agentsRepository.listCategoriesWithCounts()
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      agentCount: c.agent_count,
    }))
  }

  /**
   * Public detail: only published public/unlisted agents of active owners.
   * Everything else is a 404, including for signed-in team members (they use
   * GET /agents/:agentId instead).
   */
  public async marketplaceDetail(agentId: string, viewerId: string | null) {
    const agent = await agentsRepository.findById(agentId)
    const eligible =
      agent &&
      agent.status === 'published' &&
      (agent.visibility === 'public' || agent.visibility === 'unlisted') &&
      agent.owner_account_status === 'active'
    if (!eligible) throw agentNotFound()

    const [distribution, releases, tools, isFavorite] = await Promise.all([
      agentsRepository.ratingDistribution(agentId),
      agentsRepository.listReleasedVersions(agentId, 10),
      agentsRepository.listTools(agentId),
      viewerId ? agentsRepository.isFavorite(agentId, viewerId) : Promise.resolve(false),
    ])
    const counts = new Map(distribution.map((d) => [d.rating, d.count]))
    return {
      ...toMarketplaceAgentDto(agent),
      ratingDistribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: counts.get(stars) ?? 0 })),
      releases: releases.map((r) => ({
        versionNumber: r.version_number,
        title: r.title,
        changelog: r.changelog,
        changelogEntries: r.changelog_entries ?? [],
        publishedAt: r.published_at,
      })),
      // Names only: tool configuration is private.
      tools: tools.filter((t) => t.is_enabled).map((t) => {
        const dto = toToolDto(t, false)
        return { toolKey: dto.toolKey, toolName: dto.toolName, description: dto.description }
      }),
      isFavorite,
    }
  }
}

export const engagementService = new EngagementService()
