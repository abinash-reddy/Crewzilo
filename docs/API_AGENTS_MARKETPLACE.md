# AgentForge API — Agents, Marketplace, Versions, Reviews & Favourites (Step 5)

Base URL: `/api/v1`. Response envelope, list parameters and the team authority model are the same as in [API_USERS_TEAMS_WORKSPACES.md](API_USERS_TEAMS_WORKSPACES.md#0-conventions).

> **Scope.** These APIs manage agent *listings*, not agent *runs*. Publishing makes an agent visible in the marketplace. It does **not** deploy, host or execute it. This step does not include agent execution, LLM inference, workflow execution, deployment, C402 payment processing, Cardano contracts, revenue settlement or billing. Pricing fields are listing metadata only.

Source: `backend/src/modules/agents/` (routes, controller, validator, access, service, versions/engagement services, repository, DTOs, sanitiser). Tests: `backend/tests/agents-marketplace.test.ts`.

---

## 0. Concepts

### Visibility

| API value | Stored as | Who can view |
| --- | --- | --- |
| `private` | `private` | Personal agent: owner only. Team agent: the creator and team Owner/Admin. |
| `team` | `workspace` | Anyone with access to the agent's workspace. Requires `workspaceId` at creation. |
| `unlisted` | `unlisted` | When published: anyone who has the link (not in listings or search). Otherwise like `team`/`private`. |
| `public` | `public` | When published: everyone, including signed-out visitors, in the marketplace. |

`workspaceId` is set at creation and cannot change. A `null` workspace means a personal agent, which only its owner can see or manage.

### Statuses

`draft` → `published` ⇄ `unpublished`; any status → `archived` (read-only; versions are locked). Only `published` + `public`/`unlisted` agents whose owner account is `active` appear in the marketplace. Agents of suspended owners disappear from it.

### Permissions

Rights are computed per agent and returned as `permissions: { canEdit, canPublish, canDelete }` on management responses:

| Right | Personal agent | Team agent |
| --- | --- | --- |
| view | owner | workspace access (private: creator or Owner/Admin) |
| `canEdit` | owner | `agents:write` **and** (creator **or** team Owner/Admin) |
| `canPublish` (publish, unpublish, archive, publish/rollback versions) | owner | `agents:publish` **and** (creator **or** Owner/Admin) |
| `canDelete` | owner | `agents:publish` **and** (creator **or** Owner/Admin) |

Role permissions come from migration 0011: Owner (all), Admin and Developer (`agents:read/write/publish`), Collaborator (`agents:read/write`), Viewer (`agents:read`).

**No UUID guessing.** An agent the caller cannot view returns **404 `AGENT_NOT_FOUND`**, the same as a missing agent. A caller who can view but lacks a right gets **403 `AGENT_FORBIDDEN`**.

### Secrets

Request bodies are scanned. Keys such as `apiKey`, `secret`, `password`, `token`, `accessToken` or `credential` with a non-empty value are rejected, and so are values that look like credentials (`sk-…`, `AKIA…`, `ghp_…`, `xox…`, `AIza…`, PEM blocks, JWTs). The response is 400 `SECRET_NOT_ALLOWED` with `details.field`. Responses are also passed through a redactor. Configuration (`config`, version `snapshot`, tool `config`) is returned only to callers with `canEdit`. Marketplace responses never contain configuration, owner ids or workspace ids.

### Real numbers only

`stats.ratingAvg` is `null` until an agent has at least one review. `reviewCount`, `favoriteCount` and `executionCount` are counts of real rows; migration 0013 recomputed them from data. Nothing is estimated or seeded.

---

## 1. Shapes

### Agent (management view)

```json
{
  "id": "uuid", "name": "Research Helper", "slug": "research-helper-3f9a",
  "shortDescription": "…", "fullDescription": "…", "iconName": "file-search",
  "tags": ["research"], "visibility": "team", "status": "draft",
  "category": { "id": "uuid", "name": "Research", "slug": "research" },
  "owner": { "id": "uuid", "username": "ada", "fullName": "Ada L." },
  "workspace": { "id": "uuid", "name": "Core", "teamId": "uuid", "teamName": "Lab" },
  "currentVersion": { "id": "uuid", "versionNumber": "1.0.2", "publishedAt": "…" },
  "pricing": { "tier": "free|c402|custom", "priceAda": null, "freeTrial": false, "dailyLimit": null },
  "stats": { "ratingAvg": null, "reviewCount": 0, "favoriteCount": 0, "executionCount": 0 },
  "config": { "modelProvider": "…", "modelVariant": "…", "temperature": 0.4, "maxTokens": 4096,
              "responseFormat": "…", "personality": "…", "systemInstructions": "…",
              "workflow": { "nodes": [], "edges": [] } },
  "permissions": { "canEdit": true, "canPublish": true, "canDelete": true },
  "createdAt": "…", "updatedAt": "…"
}
```

`config` is `null` for read-only viewers.

### Marketplace agent

The same listing fields without `visibility`, `status`, `owner`, `workspace`, `config` or `permissions`. The owner appears only as `developer: { username, fullName }`. The detail view adds `ratingDistribution` (`[{stars:5..1,count}]`), `releases` (released versions with changelogs), `tools` (enabled tool names only) and `isFavorite`.

### Version

`{ id, agentId, versionNumber: "X.Y.Z", status: draft|published|archived|failed, isCurrent, title, changelog, changelogEntries: [{category: Added|Improved|Fixed, text}], sourceVersion: {id, versionNumber}|null, createdBy: {id, username}|null, publishedAt, createdAt, updatedAt, snapshot: {systemPrompt, modelConfig, workflowSnapshot}|null }`

### Review

`{ id, agentId, rating: 1–5, title, comment, author: { username, fullName }, isMine, createdAt, updatedAt }`

### Publishing record

`{ id, action: published|unpublished|archived|rolled_back, notes, version: {id, versionNumber}|null, actor: {id, username}|null, createdAt }`

---

## 2. Agents — `/agents` (signed in, active account)

| Method & path | Right | Notes |
| --- | --- | --- |
| `GET /agents/categories` | — | `{ categories: [{id, name, slug, description}] }` |
| `GET /agents` | — | Agents you can see: your own plus team agents. Query: `page`, `limit` (≤100), `sortBy` (`updatedAt`/`createdAt`/`name`), `sortOrder`, `search`, `status`, `visibility`, `workspaceId`, `categoryId`, `scope` (`all`/`mine`). Paginated. |
| `POST /agents` | `agents:write` in the workspace (personal: any user) | Body: `name` (2–140), `shortDescription` (1–280), `fullDescription?`, `categoryId?`, `tags?` (≤10, de-duplicated case-insensitively), `iconName?`, `visibility` (default `private`), `workspaceId?`, `config?`, `pricing?`. **201** `{ agent }`. |
| `GET /agents/:agentId` | view | `{ agent }` |
| `PATCH /agents/:agentId` | `canEdit` | Any create field except `workspaceId`. Changing `visibility` while published → 409 `AGENT_PUBLISHED_VISIBILITY_LOCKED`. Archived → 409 `AGENT_ARCHIVED`. |
| `DELETE /agents/:agentId` | `canDelete` | Published → 409 `AGENT_PUBLISHED`. Any execution, revenue or C402 usage history → 409 `AGENT_HAS_HISTORY` ("Archive it instead"). Otherwise removes the agent with its versions, tools, reviews and favourites; writes an audit record. |
| `POST /agents/:agentId/archive` | `canPublish` | Body `{ notes? }`. Writes a publishing record. |
| `POST /agents/:agentId/duplicate` | `canEdit` on the source | Body `{ name?, workspaceId? }`. Creates a **private draft** copy with tools. Versions, reviews and stats are not copied. **201**. |
| `GET /agents/:agentId/tools` | view | Tool `config` only for editors. |
| `PUT /agents/:agentId/tools` | `canEdit` | Body `{ tools: [{toolKey, toolName, description?, isEnabled, config?}] }` (≤50, unique lowercase keys). Replaces the whole set. |

## 3. Publishing

| Method & path | Right | Notes |
| --- | --- | --- |
| `POST /agents/:agentId/publish` | `canPublish` | Body `{ versionId?, notes? }`. Target version is `versionId`, else the current version, else the latest draft. Runs in a transaction with a row lock. The previous current version is archived and the target becomes `published` and current. The agent becomes `published`. Writes a publishing record and an audit entry. Message: *"Publishing lists the agent; it does not deploy or run it."* |
| `POST /agents/:agentId/unpublish` | `canPublish` | Not published → 409 `AGENT_NOT_PUBLISHED`. |
| `GET /agents/:agentId/publishing-history` | `canEdit` | `data: { status, currentVersionId, records: [...] }` + `meta`. |

**Publish requirements** (400 `PUBLISH_REQUIREMENTS_NOT_MET`, `details.missing: string[]`):
- name ≥ 2 characters;
- shortDescription ≥ 10;
- fullDescription ≥ 15;
- a category;
- at least 1 tag;
- visibility not `private`;
- a version exists, and its system prompt is ≥ 15 characters.

Other errors:
- 409 `AGENT_ALREADY_PUBLISHED` (no `versionId` given);
- 404 `VERSION_NOT_FOUND`;
- 409 `VERSION_NOT_PUBLISHABLE`: an archived or old version; use rollback instead.

A failed publish changes nothing. Concurrent publishes are serialised: one succeeds, the others get 409.

## 4. Versions — `/agents/:agentId/versions`

| Method & path | Right | Notes |
| --- | --- | --- |
| `GET …/versions` | view | Editors: all versions with snapshots. Other viewers: released versions only, without snapshots. |
| `POST …/versions` | `canEdit` | Body `{ versionNumber?, title?, changelog?, changelogEntries?, systemPrompt?, modelConfig?, workflowSnapshot? }`. Snapshot fields default to the agent's saved configuration and tools. `versionNumber` is canonical `X.Y.Z`; a leading `v` is stripped. If omitted, the next patch after the highest existing version is used. Duplicate → 409 `VERSION_EXISTS`. Creates a `draft`. **201**. |
| `GET …/versions/:versionId` | view | |
| `PATCH …/versions/:versionId` | `canEdit` | Content edits only on drafts; published or archived → 409 `VERSION_IMMUTABLE`. `{ status: "archived" }` archives a version: the current version → 409 `VERSION_IS_CURRENT`; a published version also needs `canPublish`. |
| `POST …/versions/:versionId/publish` | `canPublish` | Draft → current published version; the previous current version is archived. Does **not** change the agent's status (use `/publish` to list an agent). 409 `VERSION_ALREADY_PUBLISHED` / `VERSION_NOT_PUBLISHABLE`. |
| `POST …/versions/:versionId/rollback` | `canPublish` | Body `{ versionNumber?, notes? }`. The target must have been released (400 `VERSION_NEVER_RELEASED`) and must not be current (409 `VERSION_IS_CURRENT`). Creates a **new** published version copying the target's snapshot (`sourceVersion` set, title "Rollback to vX"), makes it current and archives the previous current version. No version is edited or deleted. Records `rolled_back`. **201**. |

## 5. Marketplace — `/marketplace` (public; a signed-in token is optional)

| Method & path | Notes |
| --- | --- |
| `GET /marketplace/agents` | Query: `page`, `limit` (≤50, default 12), `search` (ILIKE over name and descriptions), `category` (csv of slugs), `tags` (csv, exact case-sensitive overlap), `pricing` (`free`/`paid`), `minRating` (agents with reviews and rating ≥ value), `sort`: `popular` (executions, favourites, reviews, newest), `rating`, `newest`, `name`. Every ordering ends with `id`, so pagination is stable. Paginated with `total`/`totalPages`. |
| `GET /marketplace/categories` | `{ categories: [{ id, name, slug, description, agentCount }] }`: counts of currently listed public agents. |
| `GET /marketplace/agents/:agentId` | Published public/unlisted agents only; everything else is 404. Includes `isFavorite` for signed-in callers. |
| `GET /marketplace/agents/:agentId/reviews` | Same visibility rule. Query: `page`, `limit` (≤50), `sort` (`newest`/`highest`/`lowest`). |

Team members viewing a team or unpublished agent use `GET /agents/:agentId`.

## 6. Reviews — `/agents/:agentId/reviews`

| Method & path | Rule |
| --- | --- |
| `GET` | view; paginated; `isMine` marks your own review. |
| `POST` | Published agents only (409 `AGENT_NOT_REVIEWABLE`). Maintainers cannot review (403 `SELF_REVIEW_FORBIDDEN`). Verified email required (403 `EMAIL_NOT_VERIFIED`). One review per user (409 `REVIEW_EXISTS`). Body `{ rating: 1–5 integer, title? (≤160), comment? (≤2000) }`. Returns `{ review, stats: { ratingAvg, reviewCount } }`. **201**. |
| `PATCH /:reviewId` | Author only (403 `REVIEW_FORBIDDEN`). |
| `DELETE /:reviewId` | Author only. Returns `{ deleted, stats }`. |

The agent's `rating_avg` and `review_count` are recomputed from the review rows after each change. **Moderation is deferred:** the platform has no global moderator role, and agent owners are excluded because of the conflict of interest.

## 7. Favourites

| Method & path | Notes |
| --- | --- |
| `POST /agents/:agentId/favorite` | Published agents only (409 `AGENT_NOT_FAVORITABLE`). Idempotent: **201** `{ favorited: true, created: true }` the first time, then **200** with `created: false`. |
| `DELETE /agents/:agentId/favorite` | Idempotent: `{ favorited: false, removed }`. |
| `GET /users/me/favorites` | Paginated marketplace-shaped agents plus `favoritedAt`. Only agents that are still published and visible are returned. |

## 8. Error codes (Step 5)

| Status | Code |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `SECRET_NOT_ALLOWED`, `CATEGORY_NOT_FOUND`, `TEAM_VISIBILITY_REQUIRES_WORKSPACE`, `PUBLISH_REQUIREMENTS_NOT_MET`, `VERSION_NEVER_RELEASED` |
| 401 | `UNAUTHORIZED` (management routes without a token) |
| 403 | `AGENT_FORBIDDEN`, `WORKSPACE_FORBIDDEN`, `SELF_REVIEW_FORBIDDEN`, `EMAIL_NOT_VERIFIED`, `REVIEW_FORBIDDEN` |
| 404 | `AGENT_NOT_FOUND`, `WORKSPACE_NOT_FOUND`, `VERSION_NOT_FOUND`, `REVIEW_NOT_FOUND` |
| 409 | `AGENT_ARCHIVED`, `AGENT_PUBLISHED`, `AGENT_HAS_HISTORY`, `AGENT_ALREADY_PUBLISHED`, `AGENT_NOT_PUBLISHED`, `AGENT_PUBLISHED_VISIBILITY_LOCKED`, `VERSION_EXISTS`, `VERSION_IMMUTABLE`, `VERSION_IS_CURRENT`, `VERSION_ALREADY_PUBLISHED`, `VERSION_NOT_PUBLISHABLE`, `AGENT_NOT_REVIEWABLE`, `REVIEW_EXISTS`, `AGENT_NOT_FAVORITABLE` |

## 9. Database (migration 0013)

`infrastructure/database/migrations/0013_agent_management_and_marketplace.sql` reuses the 0004 tables (`agents`, `agent_categories`, `agent_versions`, `agent_tools`, `agent_reviews`, `agent_favorites`, `agent_publishing_records`). It adds only what the existing tables lacked:

- `agent_versions`: `created_by` (FK users, `ON DELETE SET NULL`), `title`, `changelog_entries JSONB`, `source_version_id` (FK agent_versions, `SET NULL`) for rollback lineage.
- Normalises `vX.Y.Z` version numbers to `X.Y.Z`.
- Inserts the seven marketplace categories if missing (`ON CONFLICT DO NOTHING`).
- Indexes: a partial listing index (published + public), a GIN index on `tags`, `agents(workspace_id)`, `agent_versions(agent_id, created_at)`.
- Recomputes `rating_avg`, `review_count` and `execution_count` from real rows.

`/agent-versions` is not mounted: versions live under `/agents/:agentId/versions`, and the old scaffold prefix returns 404.

## 10. Frontend integration

| Area | Live (API) | Still demo / unavailable |
| --- | --- | --- |
| Client | `src/features/agents/api/agentsApi.ts` (`agentsApi`, `marketplaceApi`, `isLiveAgentId`, `describeApiError`) | — |
| Marketplace (`/marketplace`) | Server-side search, category, pricing and rating filters, sort and pagination; real category counts; favourites (sign-in redirect); loading, empty, error and retry states | Demo catalogue reachable via an explicit, labelled toggle |
| Agent details (`/agents/:id`) | UUID ids: listing, real rating distribution, reviews (write/edit/delete own), favourite, releases, tools; management tab (publishing history, links) only when `canEdit` | Slug ids (e.g. `codegen-pro`) render the labelled demo page. "Run agent" is disabled: execution is unavailable. |
| Agent Studio (`/app/developer/create`) | Save Draft creates or updates the agent and replaces its tools on the server; `?edit=<uuid>` loads from the server; Publish = save, then reuse or create a draft version, then publish; server errors (`details.missing`, secret fields) shown | Test chat is simulated (labelled). Creating team agents from the studio is not supported yet (no workspace picker). Team agents loaded for editing keep their visibility. |
| My Agents (`/app/developer/agents`) | List own and team agents; publish, unpublish, archive, delete and duplicate after confirmation, each confirmed by the server; actions hidden by `permissions`; visibility change | Users, earnings, success rate and charts are not tracked (shown as "—" or explained). Demo catalogue behind a labelled toggle. |
| Versions (`/app/developer/versions`) | Agent selector; history with status and timestamps; create draft with changelog; publish; rollback; archive; publishing timeline | Demo workspace (environments, comparison metrics) behind a labelled toggle |

Live agent data is never written to `localStorage`. The studio's old browser-draft key is only read for a one-time import and is removed after a successful server save.
