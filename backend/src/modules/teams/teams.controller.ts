import type { NextFunction, Request, Response } from 'express'
import { sendPaginated, sendSuccess } from '../../utils/apiResponse.js'
import { listQuerySchema } from '../../validators/common.validator.js'
import { teamsService } from './teams.service.js'
import { membersListQuerySchema } from './teams.validator.js'

export class TeamsController {
  public createTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.createTeam({
        name: req.body.name,
        description: req.body.description,
        ownerId: req.user!.id,
      })
      sendSuccess(res, { team }, 201, 'Team created')
    } catch (err) {
      next(err)
    }
  }

  public listTeams = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = listQuerySchema.parse(req.query)
      const result = await teamsService.listMyTeams(req.user!.id, query)
      sendPaginated(res, result.items, result.meta)
    } catch (err) {
      next(err)
    }
  }

  public getTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.getTeam(String(req.params.teamId), req.user!.id)
      sendSuccess(res, { team })
    } catch (err) {
      next(err)
    }
  }

  public updateTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.updateTeam(
        String(req.params.teamId),
        req.user!.id,
        req.body
      )
      sendSuccess(res, { team }, 200, 'Team updated')
    } catch (err) {
      next(err)
    }
  }

  public deleteTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teamsService.deleteTeam(String(req.params.teamId), req.user!.id)
      sendSuccess(res, { deleted: true }, 200, 'Team deleted')
    } catch (err) {
      next(err)
    }
  }

  public listMembers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = membersListQuerySchema.parse(req.query)
      const result = await teamsService.listMembers(
        String(req.params.teamId),
        req.user!.id,
        query
      )
      sendPaginated(res, result.items, result.meta)
    } catch (err) {
      next(err)
    }
  }

  /** Always refused: membership requires an accepted invitation (see service). */
  public addMember = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      await teamsService.addMember(String(req.params.teamId), req.user!.id)
    } catch (err) {
      next(err)
    }
  }

  public updateMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const member = await teamsService.updateMember(
        String(req.params.teamId),
        String(req.params.memberId),
        req.user!.id,
        req.body
      )
      sendSuccess(res, { member }, 200, 'Member updated')
    } catch (err) {
      next(err)
    }
  }

  public removeMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teamsService.removeMember(
        String(req.params.teamId),
        String(req.params.memberId),
        req.user!.id
      )
      sendSuccess(res, { removed: true }, 200, 'Member removed')
    } catch (err) {
      next(err)
    }
  }

  public createInvitation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await teamsService.createInvitation(
        String(req.params.teamId),
        req.user!.id,
        req.body
      )
      sendSuccess(res, result, 201, 'Invitation created')
    } catch (err) {
      next(err)
    }
  }

  public listInvitations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitations = await teamsService.listInvitations(
        String(req.params.teamId),
        req.user!.id
      )
      sendSuccess(res, { invitations })
    } catch (err) {
      next(err)
    }
  }

  public acceptInvitation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await teamsService.acceptInvitation(
        String(req.params.invitationId),
        req.body.token,
        req.user!.id,
        req.user!.email,
        req.user!.emailVerified
      )
      sendSuccess(res, result, 200, 'Invitation accepted')
    } catch (err) {
      next(err)
    }
  }

  public rejectInvitation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await teamsService.rejectInvitation(
        String(req.params.invitationId),
        req.body.token,
        req.user!.id,
        req.user!.email,
        req.user!.emailVerified
      )
      sendSuccess(res, result, 200, 'Invitation rejected')
    } catch (err) {
      next(err)
    }
  }

  public resendInvitation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await teamsService.resendInvitation(
        String(req.params.invitationId),
        req.user!.id
      )
      sendSuccess(res, result, 200, 'Invitation resent (dev preview)')
    } catch (err) {
      next(err)
    }
  }

  public cancelInvitation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teamsService.cancelInvitation(
        String(req.params.invitationId),
        req.user!.id
      )
      sendSuccess(res, { cancelled: true }, 200, 'Invitation cancelled')
    } catch (err) {
      next(err)
    }
  }
}

export const teamsController = new TeamsController()
