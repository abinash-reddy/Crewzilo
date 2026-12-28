# Development Database Audit and Fixture Cleanup Plan

Status: **cleanup NOT executed. It waits for the owner's explicit approval.**
Audited database: `agentforge_db` (development). Audit date: 2026-12-17.
No DELETE, TRUNCATE or destructive statement has been run against the development database.

Re-run the classification at any time (read-only transaction, cannot modify data):

```bash
cd backend && npm run db:audit
```

## 1. How the pollution happened

Before Phase 0.5, `npm test` used the development `DATABASE_URL` default (`agentforge_db`), because no test database existed. Most suites clean up after themselves. One run of `backend/tests/executions.test.ts` (run tag **41b75b**, 2026-12-17 13:31:33–37 UTC) was interrupted before its cleanup ran and left its fixtures behind.

This cannot recur. Tests now run only against `agentforge_test`, and the backend refuses to start a test process against any database whose name does not end in `_test` (see [TESTING.md](TESTING.md)).

## 2. Classification rules

| Class | Rule | Action |
|---|---|---|
| `genuine` | Real account (not at the reserved `example.invalid` domain) | Keep |
| `seed_example` | ID in the dev seed range `00000000-0000-4000-8000-*` (from `infrastructure/database/seeds/dev_seed.sql`) | Keep. This is demo data, not real customer data. |
| `test_fixture` | Owner email at `example.invalid`, not seed, name or username carrying a run tag (`41b75b`, `<role>_<8 hex>`), created in one 4-second burst | Remove after approval |

## 3. Genuine and seed records (kept)

| Type | ID | Name | Created (UTC) | Notes |
|---|---|---|---|---|
| User | 66140d3c-737d-40f2-b27e-9e61173d2bf4 | abinash (owner's own account) | 2026-12-17 09:40 | Genuine. Not touched. |
| User | 00000000-0000-4000-8000-000000000001 | abinash.dev (seed demo developer) | 2026-12-17 08:53 | Seed example |
| Team | 00000000-0000-4000-8000-000000000201 | AgentForge Demo Team | 2026-12-17 08:53 | Seed example |
| Workflow | 00000000-0000-4000-8000-000000000701 | Research & Summary Pipeline (Demo) | 2026-12-17 08:53 | Seed example (draft) |
| Agent | 00000000-0000-4000-8000-000000000501 | CodeGen Pro | 2026-12-17 08:53 | Seed example; published, public, has published version 2.3.0 |
| Agent | 00000000-0000-4000-8000-000000000502 | ResearchAI | 2026-12-17 08:53 | Seed example; published, public, **no published version** |
| Agent | 00000000-0000-4000-8000-000000000503 | MarketSense | 2026-12-17 08:53 | Seed example; published, public, **no published version** |

### Integrity issues found in the seed agents (not fixed; owner decision)

1. **ResearchAI and MarketSense are `published` without a published version.** The marketplace lists them, but a run would be refused, because version resolution needs the current published version. Recommended fix (Phase 3): give the seed a published version for each, or seed them as drafts.
2. **The seed contains invented prices.** `pricing_config` holds `pay_per_use_c402` with `priceAda` 2 and 1.5. Under decision D4 these must not be shown as real prices. Recommended fix (Phase 3): replace with an explicit "pricing not configured" value, and make the UI show the unavailable state.
3. **No reviews exist** (`review_count` 0, `rating_avg` 0.00). The UI must show "No ratings yet", never "0.0".
4. **All three are demo examples owned by a fictional developer.** The marketplace should label them as examples until real publishers exist. Recommended for Phase 3: an explicit `data_origin` / "example" flag (schema change, pending approval) instead of relying on ID ranges.

## 4. Suspected test fixtures (proposed for removal)

All were created 2026-12-17 between 13:31:33 and 13:31:37 UTC by run `41b75b`. **None** has any relationship with genuine or seed records. This was checked for: team memberships in either direction, executions across the boundary, reviews and favourites on seed agents, invitations to genuine teams, financial, workflow and security rows, and audit rows by other actors. All counts were 0.

### Agents (13)

Columns: versions / tools / executions / publishing records / reviews + favourites.

| ID | Name | Status | Relations | Why test data |
|---|---|---|---|---|
| b1f7cc11-00be-4dba-80ee-07146e826303 | Valid 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| f4d47ca5-9d61-40be-b79e-e4ff6801f03d | Published 41b75b | published, public | 2 / 2 / 2 / 1 / 0 | run tag; test-owned |
| fe62b305-dec2-4918-9604-fbad5ea1623b | Foreign 41b75b | published, public | 1 / 2 / 0 / 1 / 0 | run tag; test-owned |
| cc0f2eaa-7f08-4eb3-8491-3069f081e2d3 | Private 41b75b | draft, private | 1 / 2 / 1 / 0 / 0 | run tag; test-owned |
| 8444ce4f-98bd-4796-b26e-5ecaf41193c5 | Bare 41b75b | draft, private | 0 / 0 / 0 / 0 / 0 | run tag; test-owned |
| 77a364af-d460-4e46-8e22-f4ded3baf568 | Archived 41b75b | archived | 1 / 2 / 0 / 2 / 0 | run tag; test-owned |
| 5f354791-c7d6-494a-9eff-b917392ae5a1 | Payload 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| 7f8a4e8d-323b-449f-b2ca-68cacfba2a83 | Team 41b75b | published, workspace | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| e0e37fe0-2b57-4500-b33b-c1d0f8575d73 | Idem 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| 852a89f1-af86-419b-9f23-e40477ef1017 | Quota 41b75b | published, public | 1 / 2 / 3 / 1 / 0 | run tag; test-owned |
| d17c699a-221f-416a-8a0f-26deebd7dc28 | Run 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| 92a3386a-e00a-4fa8-aebd-5a3055b79dfe | Secret 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |
| c32662cc-19f7-4f22-8822-e810cd453c74 | Prov 41b75b | published, public | 1 / 2 / 1 / 1 / 0 | run tag; test-owned |

Ten of these are publicly listed in the marketplace today.

### Users (16)

All emails are at the reserved `example.invalid` domain, and every username has the form `<role>_<8 hex>`. Columns: agents / team memberships / executions / audit rows / sessions + refresh tokens / notifications.

| ID | Username | Relations |
|---|---|---|
| 1845c664-968a-4c2b-93c2-65488beb6bff | valid_f58f7091 | 1 / 0 / 1 / 7 / 2 / 0 |
| b10502c3-4c19-4fa8-a2e8-19a90b04112d | execcat_77ce5679 | 0 / 0 / 0 / 2 / 2 / 0 |
| 4daa5dec-e635-46c0-8710-daf0e6604068 | verother_7a3b919a | 2 / 0 / 1 / 12 / 2 / 0 |
| 5dba4964-dea2-4cd3-94c6-ac65b0c198cd | payload_21ec780a | 1 / 0 / 1 / 7 / 2 / 0 |
| 03ae112b-a05e-40a6-90ad-8242e0bf7de9 | verowner_84f0558b | 3 / 0 / 2 / 13 / 2 / 0 |
| 049e9429-c11f-446b-959f-4eb87637ee1d | tdev_5af7eb9f | 0 / 1 / 1 / 4 / 2 / 1 |
| 4b8d5cfc-7afb-458b-84c7-5b408e2340fb | tviewer_6381f8ab | 0 / 1 / 0 / 3 / 2 / 1 |
| 384f8a85-c4a7-4a90-a1f4-6cd92b857078 | tcollab_2bd25740 | 0 / 1 / 0 / 3 / 2 / 1 |
| 30f2ff3d-3cf3-4960-810e-567dd3305bbc | tout_65c00d2f | 0 / 0 / 0 / 2 / 2 / 0 |
| 018edef9-ecfc-450d-a7cd-05e3e92221a1 | idem_48b438e1 | 1 / 0 / 1 / 7 / 2 / 0 |
| ad818010-f968-4a5d-bd4a-3a5ea1f894b1 | towner_fe65e590 | 1 / 1 / 0 / 14 / 2 / 5 |
| e73d9294-3fad-4825-b439-ec118689722a | run_e6da944c | 1 / 0 / 1 / 7 / 2 / 0 |
| b2a1ba5b-a58f-4854-8058-b52c803c63ec | runother_c3850b0f | 0 / 0 / 0 / 2 / 2 / 0 |
| ac58008f-fde7-47e3-924d-d98d29436570 | secret_2ee73615 | 1 / 0 / 1 / 7 / 2 / 0 |
| 21dacc98-79cb-4c16-9237-cbc88061a0e0 | quota_28a7eb2f | 1 / 0 / 3 / 10 / 2 / 0 |
| 5766c9b2-7acd-4833-8349-a103274d1e37 | prov_ec48c9da | 1 / 0 / 1 / 7 / 2 / 0 |

### Organisations, workspaces, invitations, runs

| Type | ID | Name / status | Created (UTC) | Relations |
|---|---|---|---|---|
| Team | a6d04bc7-076e-461b-9f07-aaa2ee470aef | Exec 41b75b | 13:31:35 | 4 members, all test users |
| Workspace | cc75039c-3e8b-40b7-b58a-be934db2902a | WS 41b75b | 13:31:35 | 4 members, all test users |
| Invitation | cbd3933a-9933-4461-8446-d9afcceb6b14 | accepted | 13:31:35 | test team only |
| Invitation | 146d5334-83a7-4e1f-a3cb-6349d249d665 | accepted | 13:31:35 | test team only |
| Invitation | 55b49556-bd6d-4ccd-8ee0-adc614349361 | accepted | 13:31:35 | test team only |
| Executions | 13 rows (12 completed, 1 cancelled) | — | 13:31 | All by test users on test agents; 36 steps, 39 logs, 12 metrics, 12 artifact records |
| Reviews | none | — | — | — |

## 5. Safety measures already completed

1. **Backup:** `var/backups/agentforge_db-20261217-230337.dump`, made with `pg_dump -Fc`.
   - SHA-256: `4da28ce4cf308fee572d4304589a2cb6c74ad4c8ef13aa29ba3e7e75b4bf85a6`
   - The `var/` folder is git-ignored because the backup contains personal data.
2. **Backup verified:** restored into a new scratch database `agentforge_restore_check` with `pg_restore --exit-on-error`. Exact row counts for all 58 tables match the development database.
3. **Exact impact measured on the scratch copy only.** The development database was compared before and after and is unchanged.

## 6. Cleanup script and exact impact

Script: [`infrastructure/database/maintenance/2026-12-17_remove_dev_test_fixtures.sql`](../infrastructure/database/maintenance/2026-12-17_remove_dev_test_fixtures.sql)

How the script protects itself:
- It refuses any database other than `agentforge_db` or the scratch copy.
- It targets explicit IDs only, never patterns.
- It re-verifies every ID as a test fixture first, and aborts the whole transaction on any mismatch.
- It aborts if any financial, workflow or security row references a target.
- **It ends in ROLLBACK unless run with `-v apply=1`.**

Measured impact when applied to the verified copy (382 rows across 21 tables; 37 tables unchanged):

| Table | Before → after | Removed |
|---|---|---|
| audit_logs | 109 → 2 | 107 (only rows written by the 16 test users) |
| execution_logs | 39 → 0 | 39 |
| execution_steps | 36 → 0 | 36 |
| agent_tools | 24 → 0 | 24 |
| users | 18 → 2 | 16 |
| user_profiles | 18 → 2 | 16 |
| user_sessions | 17 → 1 | 16 |
| refresh_tokens | 20 → 4 | 16 |
| email_verification_tokens | 17 → 1 | 16 |
| agents | 16 → 3 | 13 |
| agent_versions | 14 → 1 | 13 |
| executions | 13 → 0 | 13 |
| agent_publishing_records | 12 → 0 | 12 |
| execution_artifacts | 12 → 0 | 12 |
| execution_metrics | 12 → 0 | 12 |
| notifications | 8 → 0 | 8 |
| team_members | 5 → 1 | 4 |
| workspace_members | 5 → 1 | 4 |
| team_invitations | 3 → 0 | 3 |
| teams | 2 → 1 | 1 |
| workspaces | 2 → 1 | 1 |

After cleanup the copy contains exactly: users `abinash` and `abinash.dev`; agents CodeGen Pro, ResearchAI, MarketSense; the seed team, workspace and workflow.

**Audit-log note:** `audit_logs` uses `ON DELETE RESTRICT`, so the test users cannot be removed while their 107 audit rows exist. Those rows record test activity only (no other actor, no genuine team). If you prefer to keep them, the alternative is to keep the 16 users as deactivated accounts and only unpublish or archive the 13 agents. Say which you prefer.

## 7. Commands (to run only after approval)

```bash
# 1. Dry run (rolls back; prints the verification result and remaining counts)
docker exec -i agentforge-postgres psql -U agentforge -d agentforge_db -v ON_ERROR_STOP=1 \
  < infrastructure/database/maintenance/2026-12-17_remove_dev_test_fixtures.sql

# 2. Apply (only with explicit approval)
docker exec -i agentforge-postgres psql -U agentforge -d agentforge_db -v ON_ERROR_STOP=1 -v apply=1 \
  < infrastructure/database/maintenance/2026-12-17_remove_dev_test_fixtures.sql

# 3. Verify
cd backend && npm run db:audit

# Restore if ever needed (into the dev DB, after stopping the backend):
#   pg_restore --clean --if-exists -d agentforge_db var/backups/agentforge_db-20261217-230337.dump
```

The scratch database `agentforge_restore_check` can be dropped once you have reviewed this plan. I will not drop it without your go-ahead.
