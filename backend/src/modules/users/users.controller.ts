import type { NextFunction, Request, Response } from 'express'
import { sendPaginated, sendSuccess } from '../../utils/apiResponse.js'
import { usersService } from './users.service.js'
import { usersListQuerySchema } from './users.validator.js'

export class UsersController {
  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = usersListQuerySchema.parse(req.query)
      const result = await usersService.listUsers({ ...query, actorUserId: req.user!.id })
      sendPaginated(res, result.items, result.meta)
    } catch (err) {
      next(err)
    }
  }

  public getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await usersService.getUserById(req.user!.id, req.user!.id)
      sendSuccess(res, { user })
    } catch (err) {
      next(err)
    }
  }

  public updateMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await usersService.updateMe(req.user!.id, req.body, req.ip ?? null)
      sendSuccess(
        res,
        result,
        200,
        result.emailVerification
          ? 'Profile updated. Please verify your new email address.'
          : 'Profile updated'
      )
    } catch (err) {
      next(err)
    }
  }

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await usersService.getUserById(String(req.params.id), req.user!.id)
      sendSuccess(res, { user })
    } catch (err) {
      next(err)
    }
  }

  public adminUpdate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await usersService.adminUpdateUser(
        String(req.params.id),
        req.user!.id,
        req.body,
        req.ip ?? null
      )
      sendSuccess(res, { user }, 200, 'User updated')
    } catch (err) {
      next(err)
    }
  }

  public getActivity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const activity = await usersService.getActivity(String(req.params.id), req.user!.id)
      sendSuccess(res, { activity })
    } catch (err) {
      next(err)
    }
  }
}

export const usersController = new UsersController()
