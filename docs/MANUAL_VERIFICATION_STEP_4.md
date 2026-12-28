# Manual Verification — Step 4 (Users, Teams & Workspaces)

> **Status: NOT YET EXECUTED IN A BROWSER.** No browser automation tool was available when this
> checklist was written (Step 4.2). Every step below requires **manual execution**. Record the actual
> result in the `Result` column. Automated coverage for the same behaviour is listed at the end.

## 0. Setup

| | |
| --- | --- |
| Backend | `cd backend && npm run dev` → `http://localhost:4000/api/v1/health` returns 200 |
| Frontend | `npm run dev` (repo root) → `http://localhost:5173` |
| Mode | `NODE_ENV=development`. **No email provider is configured.** Verification and invitation emails are *not sent*; the app shows a **dev preview link** instead. |
| Browsers | Use two separate browser profiles, or one normal window and one private window, so two users can be signed in at once. |

Accounts to create (use `@example.invalid` addresses; nothing is delivered):

| Name | Purpose |
| --- | --- |
| **A** `owner_a@example.invalid` | Team Owner |
| **B** `member_b@example.invalid` | Invitee, later Admin |
| **C** `outsider_c@example.invalid` | Unrelated user, never invited |
| **D** `owner_d@example.invalid` | Owner of a second, unrelated team (step 12) |

For each account: open `/get-started`, register, then click the **dev preview verification link**
shown after registration (`/verify-email?token=…`). Expected: "email verified" confirmation.

---

| # | Step | Expected result | Result |
| --- | --- | --- | --- |
| **1** | **Sign in and open Team Management.** As A, go to `/signin`, sign in, open `/app/developer/team`. | The page loads without errors. A has no team yet, so a **"Create your first team"** form is shown. No demo members are presented as real data. The live/demo indicator says the page is connected to the API. | ☐ |
| **2** | **Create a team.** Enter name `Verification Team`, submit. | Green confirmation. The team picker shows `Verification Team`, A's role badge says **Owner**, and the Members tab lists exactly one member (A, Owner, active). Reload the page: still the same. | ☐ |
| **3** | **Invite another verified user.** Click *Invite member*, email `member_b@example.invalid`, role **Developer**, send. | Green message: *"Invitation created … No mail provider is configured, so no email was sent. Dev preview link for the invitee: http://localhost:5173/app/developer/team?invitationId=…&token=…"*. The message stays until dismissed. **Copy the link.** The Invitations tab shows the invite as **Pending**, with no token visible. B does **not** appear in Members yet. | ☐ |
| **4** | **Accept as the invitee.** In the second browser (signed out), paste the link. Sign in as B. | The sign-in page redirects back to the link **with its query string intact**. The Team page shows the **invitation banner** with *Accept invitation* / *Decline*. Click **Accept invitation** → success message, the banner disappears, the query string is removed from the URL, and the team is selected. Pasting the same link again → red error *"Invitation has already been accepted"* (single use). | ☐ |
| **4b** | *(Negative)* Repeat 3–4 with an **unverified** account (register but skip verification). | Accept fails with a red message about verifying the email first (`EMAIL_NOT_VERIFIED`). No membership is created. | ☐ |
| **5** | **Accepted member is in the correct team.** As A, reload `/app/developer/team`. | Members lists B as **Developer**, active. The invitation shows **Accepted**. B sees `Verification Team` in their team picker and nothing else. | ☐ |
| **6** | **Direct add of an arbitrary user is rejected.** The UI offers no direct-add control (only *Invite*). Verify the API: sign in as A with `curl` (below) and call the old endpoint with C's user id. | `403` with `"code":"INVITATION_REQUIRED"`. A random UUID gives the **same** 403 (no account probing). C still has no membership (C's team picker is empty). | ☐ |
| **7a** | **Role change by Owner.** As A, change B from Developer → **Admin**. | Success. B's role badge (after reload as B) shows Admin. | ☐ |
| **7b** | **Admin limits.** Invite and accept a third account (e.g. C, so C is now a member) as Viewer. As **B (Admin)**: change C Viewer → Collaborator. Then try to set C to **Admin** or **Owner**, and try to change A. | Viewer → Collaborator succeeds. Granting Admin/Owner fails (red, `PRIVILEGE_ESCALATION`). Any change to A fails. B cannot change their own role. | ☐ |
| **7c** | **Final owner.** As A, try to demote or remove yourself while you are the only Owner. | Refused with a red message (`FINAL_OWNER_PROTECTED`). A remains Owner. | ☐ |
| **7d** | **Removal.** As B (Admin), remove C. As A, remove B. | Both succeed. Removed users disappear from Members and lose the team (and its workspaces) in their own picker after reload. | ☐ |
| **8a** | **User Management as an administrator.** As A (Owner), open `/app/developer/users` → Users tab. | Live banner. Only users who share a team that A manages are listed (A and current members). C is **not** listed after removal. Opening a profile shows *"N teams · N executions (limited to teams you manage)"* plus recent activity. Delete/Import are unavailable in live mode, and the role select points to the Team page. | ☐ |
| **8b** | **User Management as a non-admin.** As a user who is only a Developer/Viewer everywhere (or no team), open `/app/developer/users`. | Notice: *"Only team Owners and Admins can list users. Showing demo data."* No real user data appears. | ☐ |
| **9** | **Profile update persists.** As A, open `/app/developer/settings` → Profile. Change *Title* and *Bio*, click Save. Reload the page (F5). | Green "Profile saved to your account." after the server confirms. After reload, the new values are loaded from the backend. DevTools → Application → localStorage contains **no** real profile data for A. | ☐ |
| **9b** | **Unsaved edits are protected.** Edit a field without saving, switch browser tabs and come back, then try to close the tab. | Your edit is still there (not overwritten by the refetch). The browser asks to confirm leaving the page. | ☐ |
| **10** | **Email change and verification.** In Settings change the email to `owner_a2@example.invalid` and save. | Message: *"Profile saved. Your email changed and must be verified. No mail provider is configured, so no email was sent. Dev verification link: …/verify-email?token=…"*. Before clicking it, an invitation to the new address cannot be accepted (`EMAIL_NOT_VERIFIED`). Open the link → verified, and acceptance now works. Sign in again using the new email. | ☐ |
| **11** | **Failed saves do not show success.** Stop the backend (Ctrl+C), then edit the profile and click Save. Also try a username that another account already uses (backend running). | Red error (network failure / *"Username is already taken"*). **No** green success message. The edit stays in the form, and a retry after restarting the backend succeeds. | ☐ |
| **12** | **Activity counts cannot expose another team.** As D create `Team D`. Re-invite **B** into A's team if B was removed in 7d. Invite **B** into Team D (B accepts), so B belongs to A's team and to D's team. Optionally seed executions (SQL below). As A open B's profile in User Management; as D do the same. | A sees **1 team** and only executions/events from A's team. D sees **1 team** and only Team D's figures. For B's own view, no page shows self-activity counts, so call `GET /users/<B id>/activity` with B's token (see Helpers): `scope:"self"`, **2 teams** and all executions. Neither owner sees the other team's events. | ☐ |

---

## Helpers

### Step 6 — call the disabled endpoint

```bash
API=http://localhost:4000/api/v1
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"identifier":"owner_a@example.invalid","password":"<A password>"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.accessToken')
TEAM=$(curl -s $API/teams -H "Authorization: Bearer $TOKEN" | node -pe 'JSON.parse(require("fs").readFileSync(0)).data[0].id')

# C's id: C signs in and reads it from GET /users/me (A is not allowed to look C up)
curl -s -X POST $API/teams/$TEAM/members -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"userId":"<C user id>","role":"Viewer"}'
# expect: 403 {"success":false,"error":{"code":"INVITATION_REQUIRED",...}}
```

### Step 12 — optional execution seed (psql, development database only)

```sql
-- ids: B's user id, a workspace in A's team (WS_A) and one in Team D (WS_D)
INSERT INTO agents (owner_id, name, slug, short_description)
  VALUES ('<B>', 'Manual scope agent', 'manual-scope-agent', 'manual check') RETURNING id;
INSERT INTO executions (agent_id, user_id, workspace_id) VALUES
  ('<agent>', '<B>', '<WS_A>'), ('<agent>', '<B>', '<WS_D>'), ('<agent>', '<B>', '<WS_D>');
-- expected: A sees 1 execution, D sees 2, B (self) sees 3
-- cleanup:
DELETE FROM executions WHERE agent_id = '<agent>'; DELETE FROM agents WHERE id = '<agent>';
```

## Automated coverage of the same behaviour

`backend/tests/users-teams-workspaces-security.test.ts` (run with `cd backend && npm test`):

| Manual step | Automated test |
| --- | --- |
| 2–5, 4b | `Teams, Members, Invitations, and Workspaces full lifecycle…`, `V6/V7: acceptance needs a verified, matching email…`, `4.2 consent: administrators cannot add arbitrary users directly` |
| 6 | `4.2 consent: administrators cannot add arbitrary users directly`, endpoint sweep |
| Cross-team invite | `4.2 consent: an invitation only ever creates membership in its own team`, `V2` |
| Concurrency | `Transactions: concurrent accepts…`, `4.2 consent: acceptance keeps existing roles and concurrent accepts…` |
| 7 | `V8: role hierarchy, escalation attempts and final-owner protection`, `V1: admins cannot admin-update peers or superiors` |
| 8 | `V1: user directory, profiles, activity and admin updates are scoped to managed teams` |
| 10 | `V7: changing email resets verification…` |
| 12 | `4.2 activity: counts and events are limited to teams the viewer manages` |
| 9, 11 (client logic) | `tests/frontend/profileSync.test.mjs`, `tests/frontend/api-client.test.mjs` (`npm test` at repo root) |

The React rendering of these pages (banners, toasts, form states) has **no automated coverage**.
That is what this checklist is for.
