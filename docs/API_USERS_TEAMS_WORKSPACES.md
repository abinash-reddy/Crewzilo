# AgentForge API — Users, Teams, Invitations & Workspaces (`/api/v1`)

30 routes. Every route requires `Authorization: Bearer <accessToken>` and an active account
(`requireAuth`, `requireActiveAccount`); otherwise `401` / `403 ACCOUNT_INACTIVE`.

Typed frontend client: `src/features/auth/api/userTeamWorkspaceApi.ts` (one method per usable route;
the always-refused direct `POST /teams/:teamId/members` has no client method).
Tests: `backend/tests/users-teams-workspaces*.test.ts`, `tests/frontend/*.test.mjs`.

## 0. Conventions

### Response envelope

```jsonc
// success (sendSuccess)
{ "success": true, "message": "optional", "data": { ... }, "timestamp": "2026-12-17T09:00:00.000Z" }

// list endpoints (sendPaginated): data is an array, plus meta
{ "success": true, "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3, "sortBy": "createdAt", "sortOrder": "desc" }, "timestamp": "..." }

// error
{ "success": false, "error": { "code": "FORBIDDEN", "message": "...", "details": { } }, "timestamp": "..." }
```

`details` is present for `400 VALIDATION_ERROR` (Zod `flatten()` output) and some domain errors.

### List query parameters

`page` (≥1, default 1), `limit` (1–100, default 20), `sortOrder` (`asc`|`desc`), `search`.

### Authority model

There is **no platform-wide administrator**. Authority over other people is always
**team-scoped**:

| Role (rank) | Team powers |
| --- | --- |
| `Owner` (1) | Everything, including Owner roles and deleting the team |
| `Admin` (2) | Manage members **ranked below Admin**, invitations, workspaces |
| `Developer` (3) | Create workspaces; no member management |
| `Collaborator` (4), `Viewer` (5) | Read access to the team |

Rules enforced server-side:

- Non-Owners can only change or remove members with a **lower** role than their own, and can
  never grant a role above their own. Nobody can escalate themselves.
- The **final Owner** cannot be demoted, suspended or removed (`409 FINAL_OWNER_PROTECTED`).
- A user is visible or manageable by another user only through a team in which the actor is an
  active `Owner`/`Admin` and the target is a member.
- **Membership requires consent.** A user becomes a team member only by accepting an invitation
  (token + matching, verified email). Administrators cannot add accounts directly.
- Workspace access requires **active membership of the parent team**. Suspending a team member
  removes their access to every workspace of that team.

## 1. Users API

> `GET /users/me/favorites` (Step 5) is documented in [API_AGENTS_MARKETPLACE.md](API_AGENTS_MARKETPLACE.md#7-favourites).

| Method | Endpoint | Who | Response `data` |
| --- | --- | --- | --- |
| `GET` | `/users` | Holder of `team:manage`; returns only users in teams you own/administer | `UserProfile[]` + `meta` |
| `GET` | `/users/me` | Self | `{ user: UserProfile }` |
| `PATCH` | `/users/me` | Self | `{ user: UserProfile, emailVerification: null \| { required: true, devMailPreview } }` |
| `GET` | `/users/:id` | Self, or Owner/Admin of a team the user belongs to | `{ user: UserProfile }` |
| `PATCH` | `/users/:id` | Owner/Admin who **outranks** the user in a shared team (not self) | `{ user: UserProfile }` |
| `GET` | `/users/:id/activity` | As `GET /users/:id` | `{ activity: { scope, teamCount, executionCount, recentEvents[] } }` |

- `GET /users` filters: `status` (`active`\|`pending`\|`suspended`\|`deactivated`), `sortBy`
  (`createdAt`\|`username`\|`email`\|`fullName`).
- `PATCH /users/me` body (all optional): `fullName` (2–120), `username` (3–40, `[a-zA-Z0-9._-]`),
  `email`, `title`, `bio` (≤300), `location`, `phone`, `websiteUrl`, `avatarUrl`,
  `socialLinks` (record), `skills`/`interests` (≤25), `categories` (≤10). Send `""` to clear a
  text field. **Changing `email` sets `emailVerified=false`** and issues a verification email.
- `PATCH /users/:id` body: `accountStatus`, `fullName`, `title`. `accountStatus` is global, so it
  additionally requires that the actor outranks the target in **every** active team of the target
  (`403 ACCOUNT_STATUS_OUT_OF_SCOPE`); otherwise suspend the team membership instead.
- Activity scoping. Viewing yourself returns `scope: "self"` and all of your own activity. Viewing
  another user returns `scope: "managedTeams"`, and **every figure** is limited to the set of teams in
  which you are an active Owner/Admin and the user is a member (any membership status):
  - `teamCount`: the user's **active** memberships among those teams only;
  - `executionCount`: executions whose workspace belongs to one of those teams (executions with no
    workspace are personal and never counted for others);
  - `recentEvents`: the latest 15 audit events recorded against one of those teams.

  Nothing about the user's other teams can be inferred from the response.

`UserProfile`: `id, email, username, accountStatus, emailVerified, fullName, avatarUrl, bio, title,
location, phone, websiteUrl, socialLinks, skills, interests, categories, createdAt, updatedAt`.
Password hashes and tokens are never returned.

```json
// PATCH /api/v1/users/me
{ "fullName": "Ada Lovelace", "title": "AI Agent Architect", "skills": ["React", "TypeScript"] }
```

## 2. Teams & Members API

| Method | Endpoint | Who | Response `data` |
| --- | --- | --- | --- |
| `POST` | `/teams` | Any user (becomes `Owner`, transactional) | `{ team }` (201) |
| `GET` | `/teams` | Any user — own active teams | `Team[]` + `meta` |
| `GET` | `/teams/:teamId` | Active member | `{ team }` incl. `myRole` |
| `PATCH` | `/teams/:teamId` | Owner/Admin | `{ team }` |
| `DELETE` | `/teams/:teamId` | Owner | `{ deleted: true }`; `409 TEAM_HAS_DEPENDENCIES` if audit/financial history exists |
| `GET` | `/teams/:teamId/members` | Active member; filters `role`, `status` | `TeamMember[]` + `meta` |
| `POST` | `/teams/:teamId/members` | **Disabled.** Non-members: `403 TEAM_FORBIDDEN`; non-admins: `403 FORBIDDEN`; Owner/Admin: always `403 INVITATION_REQUIRED` | never creates a membership |
| `PATCH` | `/teams/:teamId/members/:memberId` | Owner/Admin per hierarchy; body `{ role?, membershipStatus? }` | `{ member }` |
| `DELETE` | `/teams/:teamId/members/:memberId` | Owner/Admin per hierarchy | `{ removed: true }` (also removes the user's workspace seats in that team) |

`POST /teams/:teamId/members` is kept so older clients get a clear error instead of a 404. It ignores
the body and never looks up the target user, so it cannot be used to find out whether an account
exists. Use `POST /teams/:teamId/invitations` instead.

`Team`: `id, name, slug, description, ownerId, memberCount, workspaceCount, myRole?, createdAt, updatedAt`.
`TeamMember`: `id` (membership id, used as `:memberId`), `teamId, userId, fullName, email, username,
role, membershipStatus (active|pending|suspended), joinedAt, lastActiveAt`.

## 3. Team Invitations API

| Method | Endpoint | Who | Response `data` |
| --- | --- | --- | --- |
| `POST` | `/teams/:teamId/invitations` | Owner/Admin; body `{ email, role?, workspaceId?, message? }` | `{ invitation, devMailPreview }` (201) |
| `GET` | `/teams/:teamId/invitations` | Owner/Admin | `{ invitations: Invitation[] }` |
| `POST` | `/invitations/:invitationId/accept` | Recipient; body `{ token }` | `{ teamId, role }` |
| `POST` | `/invitations/:invitationId/reject` | Recipient; body `{ token }` | `{ rejected: true }` |
| `POST` | `/invitations/:invitationId/resend` | Owner/Admin; **pending or expired only** | `{ invitationId, devMailPreview }` |
| `DELETE` | `/invitations/:invitationId` | Owner/Admin; **pending only** | `{ cancelled: true }` |

Lifecycle and safeguards:

- Tokens: 32 random bytes (`crypto.randomBytes`), stored only as a SHA-256 hash, compared in
  constant time, valid 7 days. Resend rotates the token (old links stop working).
- Create: `role` cannot be `Owner`; `workspaceId` must belong to the same team
  (`400 WORKSPACE_NOT_IN_TEAM`); `409 ALREADY_MEMBER` if the email already belongs to a member;
  `409 DUPLICATE_INVITATION` for an open invite.
- Accept/reject require: status `pending` (`409 INVITATION_NOT_PENDING`), not expired
  (`410 INVITATION_EXPIRED`), the signed-in email matches (`403 INVITATION_EMAIL_MISMATCH`), a valid
  token (`400 INVALID_INVITATION_TOKEN`) and a **verified** email (`403 EMAIL_NOT_VERIFIED`).
- Accept is one transaction with a conditional `pending → accepted` update, so concurrent accepts
  succeed once. It never changes an existing membership (`409 ALREADY_MEMBER`, rolled back).
- Lists report a pending invitation past `expiresAt` as `expired`.
- `devMailPreview` (including the raw token link) is returned **only when `NODE_ENV !== production`**
  because no mail provider is configured; in production it is `null`.

`Invitation`: `id, teamId, invitedByUserId, email, role, workspaceId, status
(pending|accepted|rejected|expired|cancelled), message, expiresAt, acceptedAt, createdAt` — no token fields.

Frontend invitation links point to `/app/developer/team?invitationId=…&token=…`; the Team page shows
an accept/decline banner and sends the token only in the POST body.

## 4. Workspaces & Workspace Members API

| Method | Endpoint | Who | Response `data` |
| --- | --- | --- | --- |
| `POST` | `/workspaces` | Team Owner/Admin/Developer; body `{ teamId, name, description? }` | `{ workspace }` (201) |
| `GET` | `/workspaces` | Active team members: workspaces with an active seat, plus all team workspaces for team Owners/Admins; filter `teamId` | `Workspace[]` + `meta` |
| `GET` | `/workspaces/:workspaceId` | Seat holder or team Owner/Admin (active team member) | `{ workspace }` incl. `myRole` |
| `PATCH` | `/workspaces/:workspaceId` | Effective Owner/Admin; body `{ name?, description?, setAsDefault? }` | `{ workspace }` |
| `DELETE` | `/workspaces/:workspaceId` | Effective Owner/Admin | `{ deleted: true }`; `409 WORKSPACE_HAS_DEPENDENCIES` while agents/workflows exist |
| `GET` | `/workspaces/:workspaceId/members` | Seat holder or team Owner/Admin | `{ members: WorkspaceMember[] }` |
| `POST` | `/workspaces/:workspaceId/members` | Effective Owner/Admin; body `{ userId, role? }` | `{ member }` (201); `400 NOT_TEAM_MEMBER` |
| `PATCH` | `/workspaces/:workspaceId/members/:memberId` | Effective Owner/Admin; body `{ role }` | `{ member }` |
| `DELETE` | `/workspaces/:workspaceId/members/:memberId` | Effective Owner/Admin | `{ removed: true }`; `409 WORKSPACE_OWNER_PROTECTED` |

- **Effective role** = the stronger of the workspace seat role and the team role (if team Owner/Admin).
- Role grants: never above your own effective role; only an effective `Owner` grants or changes
  `Owner`; non-Owners only change seats ranked below them; you cannot assign or change your own seat
  (`403 PRIVILEGE_ESCALATION`).

`Workspace`: `id, teamId, teamName?, name, slug, description, ownerId, memberCount, agentCount,
workflowCount, myRole?, createdAt, updatedAt`.

## 5. Error codes

| Status | Codes |
| --- | --- |
| `400` | `VALIDATION_ERROR`, `NOT_TEAM_MEMBER`, `WORKSPACE_NOT_IN_TEAM`, `INVALID_INVITATION_TOKEN` |
| `401` | `UNAUTHORIZED`, `INVALID_ACCESS_TOKEN`, `SESSION_REVOKED` |
| `403` | `FORBIDDEN`, `ACCOUNT_INACTIVE`, `TEAM_FORBIDDEN`, `WORKSPACE_FORBIDDEN`, `PRIVILEGE_ESCALATION`, `SELF_ADMIN_UPDATE_FORBIDDEN`, `ACCOUNT_STATUS_OUT_OF_SCOPE`, `INVITATION_EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `INVITATION_REQUIRED` |
| `404` | `USER_NOT_FOUND`, `TEAM_NOT_FOUND`, `MEMBER_NOT_FOUND`, `WORKSPACE_NOT_FOUND`, `INVITATION_NOT_FOUND` |
| `409` | `EMAIL_EXISTS`, `USERNAME_EXISTS`, `ALREADY_MEMBER`, `DUPLICATE_INVITATION`, `INVITATION_NOT_PENDING`, `FINAL_OWNER_PROTECTED`, `TEAM_HAS_DEPENDENCIES`, `WORKSPACE_HAS_DEPENDENCIES`, `WORKSPACE_OWNER_PROTECTED` |
| `410` | `INVITATION_EXPIRED` |
| `429` | `RATE_LIMIT_EXCEEDED` |
