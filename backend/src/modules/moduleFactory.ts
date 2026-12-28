import { Router, type NextFunction, type Request, type Response } from 'express'
import { validateRequest } from '../middleware/validate.js'
import { BaseRepository, type ResourceDescriptor } from '../repositories/base.repository.js'
import { BaseService } from '../services/base.service.js'
import { sendPaginated, sendSuccess } from '../utils/apiResponse.js'
import { listQuerySchema, resourceIdParamsSchema } from '../validators/common.validator.js'

export interface DomainModule {
  name: string
  routePath: string
  router: Router
  service: BaseService
  repository: BaseRepository
}

/**
 * Creates a standardized controller-service-repository module scaffold
 * with Zod request validation, pagination, filtering, and sorting support.
 */
export function createDomainModule(
  routePath: string,
  descriptor: ResourceDescriptor
): DomainModule {
  const repository = new BaseRepository(descriptor)
  const service = new BaseService(repository)
  const router = Router()

  router.get(
    '/',
    validateRequest({ query: listQuerySchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = listQuerySchema.parse(req.query)
        const result = await service.listScaffold(query)
        sendPaginated(
          res,
          result.items,
          result.meta,
          `${descriptor.module} list endpoint scaffold`
        )
      } catch (err) {
        next(err)
      }
    }
  )

  router.get('/status', (_req: Request, res: Response) => {
    sendSuccess(res, service.getModuleSummary())
  })

  router.get(
    '/:id',
    validateRequest({ params: resourceIdParamsSchema }),
    (req: Request, res: Response) => {
      sendSuccess(res, {
        module: descriptor.module,
        id: req.params.id,
        status: 'architecture-scaffold',
      })
    }
  )

  return {
    name: descriptor.module,
    routePath,
    router,
    service,
    repository,
  }
}
