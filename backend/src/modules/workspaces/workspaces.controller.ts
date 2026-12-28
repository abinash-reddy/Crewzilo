import type { NextFunction, Request, Response } from 'express'
import { sendPaginated, sendSuccess } from '../../utils/apiResponse.js'
import { workspacesService } from './workspaces.service.js'
import { workspacesListQuerySchema } from './workspaces.validator.js'

export class WorkspacesController {
  public create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workspace = await workspacesService.createWorkspace({
        teamId: req.body.teamId,
        name: req.body.name,
        description: req.body.description,
        ownerId: req.user!.id,
      })
      sendSuccess(res, { workspace }, 201, 'Workspace created')
    } catch (err) {
      next(err)
    }
  }

  public list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = workspacesListQuerySchema.parse(req.query)
      const result = await workspacesService.listWorkspaces(req.user!.id, query)
      sendPaginated(res, result.items, result.meta)
    } catch (err) {
      next(err)
    }
  }

  public getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workspace = await workspacesService.getWorkspace(
        String(req.params.workspaceId),
        req.user!.id
      )
      sendSuccess(res, { workspace })
    } catch (err) {
      next(err)
    }
  }

  public update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workspace = await workspacesService.updateWorkspace(
        String(req.params.workspaceId),
        req.user!.id,
        req.body
      )
      sendSuccess(res, { workspace }, 200, 'Workspace updated')
    } catch (err) {
      next(err)
    }
  }

  public remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await workspacesService.deleteWorkspace(
        String(req.params.workspaceId),
        req.user!.id
      )
      sendSuccess(res, { deleted: true }, 200, 'Workspace deleted')
    } catch (err) {
      next(err)
    }
  }

  public listMembers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const members = await workspacesService.listMembers(
        String(req.params.workspaceId),
        req.user!.id
      )
      sendSuccess(res, { members })
    } catch (err) {
      next(err)
    }
  }

  public assignMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const member = await workspacesService.assignMember(
        String(req.params.workspaceId),
        req.user!.id,
        req.body
      )
      sendSuccess(res, { member }, 201, 'Workspace member assigned')
    } catch (err) {
      next(err)
    }
  }

  public updateMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const member = await workspacesService.updateMemberRole(
        String(req.params.workspaceId),
        String(req.params.memberId),
        req.user!.id,
        req.body.role
      )
      sendSuccess(res, { member }, 200, 'Workspace member updated')
    } catch (err) {
      next(err)
    }
  }

  public removeMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await workspacesService.removeMember(
        String(req.params.workspaceId),
        String(req.params.memberId),
        req.user!.id
      )
      sendSuccess(res, { removed: true }, 200, 'Workspace member removed')
    } catch (err) {
      next(err)
    }
  }
}

export const workspacesController = new WorkspacesController()
