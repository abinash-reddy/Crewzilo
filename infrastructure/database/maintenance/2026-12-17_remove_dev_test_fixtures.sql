-- =============================================================================
-- One-off maintenance: remove backend-test fixtures left in the DEVELOPMENT DB.
--
-- Origin: an interrupted run of backend/tests/executions.test.ts (run tag 41b75b,
-- 2026-12-17 13:31:33-37) executed while tests still shared agentforge_db.
-- Tests now use the isolated agentforge_test database (see CLAUDE.md), so this
-- should not recur.
--
-- SAFE BY DEFAULT: ends in ROLLBACK unless run with  -v apply=1
--   dry run : psql -d agentforge_db -v ON_ERROR_STOP=1 -f <this file>
--   apply   : psql -d agentforge_db -v ON_ERROR_STOP=1 -v apply=1 -f <this file>
--
-- Targets are EXPLICIT ids (not patterns). Every id is re-verified to be a test
-- fixture before anything is deleted; any mismatch aborts the whole transaction.
-- Genuine records are never selected: seed data (ids 00000000-0000-4000-8000-*)
-- and real accounts (non example.invalid emails) are excluded and asserted.
-- Audit rows written BY these test users are removed because audit_logs uses
-- ON DELETE RESTRICT; no audit row by any other actor is touched.
-- =============================================================================
\set ON_ERROR_STOP 1
BEGIN;

DO $$
BEGIN
  IF current_database() NOT IN ('agentforge_db', 'agentforge_restore_check') THEN
    RAISE EXCEPTION 'Refusing to run on database %', current_database();
  END IF;
END $$;

CREATE TEMP TABLE fx_users (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO fx_users (id) VALUES
  ('1845c664-968a-4c2b-93c2-65488beb6bff'), -- valid_f58f7091
  ('b10502c3-4c19-4fa8-a2e8-19a90b04112d'), -- execcat_77ce5679
  ('4daa5dec-e635-46c0-8710-daf0e6604068'), -- verother_7a3b919a
  ('5dba4964-dea2-4cd3-94c6-ac65b0c198cd'), -- payload_21ec780a
  ('03ae112b-a05e-40a6-90ad-8242e0bf7de9'), -- verowner_84f0558b
  ('049e9429-c11f-446b-959f-4eb87637ee1d'), -- tdev_5af7eb9f
  ('4b8d5cfc-7afb-458b-84c7-5b408e2340fb'), -- tviewer_6381f8ab
  ('384f8a85-c4a7-4a90-a1f4-6cd92b857078'), -- tcollab_2bd25740
  ('30f2ff3d-3cf3-4960-810e-567dd3305bbc'), -- tout_65c00d2f
  ('018edef9-ecfc-450d-a7cd-05e3e92221a1'), -- idem_48b438e1
  ('ad818010-f968-4a5d-bd4a-3a5ea1f894b1'), -- towner_fe65e590
  ('e73d9294-3fad-4825-b439-ec118689722a'), -- run_e6da944c
  ('b2a1ba5b-a58f-4854-8058-b52c803c63ec'), -- runother_c3850b0f
  ('ac58008f-fde7-47e3-924d-d98d29436570'), -- secret_2ee73615
  ('21dacc98-79cb-4c16-9237-cbc88061a0e0'), -- quota_28a7eb2f
  ('5766c9b2-7acd-4833-8349-a103274d1e37'); -- prov_ec48c9da

CREATE TEMP TABLE fx_agents (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO fx_agents (id) VALUES
  ('b1f7cc11-00be-4dba-80ee-07146e826303'), -- Valid 41b75b
  ('f4d47ca5-9d61-40be-b79e-e4ff6801f03d'), -- Published 41b75b
  ('fe62b305-dec2-4918-9604-fbad5ea1623b'), -- Foreign 41b75b
  ('cc0f2eaa-7f08-4eb3-8491-3069f081e2d3'), -- Private 41b75b
  ('8444ce4f-98bd-4796-b26e-5ecaf41193c5'), -- Bare 41b75b
  ('77a364af-d460-4e46-8e22-f4ded3baf568'), -- Archived 41b75b
  ('5f354791-c7d6-494a-9eff-b917392ae5a1'), -- Payload 41b75b
  ('7f8a4e8d-323b-449f-b2ca-68cacfba2a83'), -- Team 41b75b
  ('e0e37fe0-2b57-4500-b33b-c1d0f8575d73'), -- Idem 41b75b
  ('852a89f1-af86-419b-9f23-e40477ef1017'), -- Quota 41b75b
  ('d17c699a-221f-416a-8a0f-26deebd7dc28'), -- Run 41b75b
  ('92a3386a-e00a-4fa8-aebd-5a3055b79dfe'), -- Secret 41b75b
  ('c32662cc-19f7-4f22-8822-e810cd453c74'); -- Prov 41b75b

CREATE TEMP TABLE fx_teams (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO fx_teams (id) VALUES
  ('a6d04bc7-076e-461b-9f07-aaa2ee470aef'); -- Exec 41b75b

-- ---------------------------------------------------------------- verification
DO $$
DECLARE n int;
BEGIN
  -- every target user exists and is a non-seed example.invalid test identity
  SELECT count(*) INTO n FROM users u JOIN fx_users f ON f.id = u.id
   WHERE u.email LIKE '%@example.invalid' AND u.id::text NOT LIKE '00000000-%';
  IF n <> 16 THEN RAISE EXCEPTION 'expected 16 test users, verified %', n; END IF;

  -- every target agent exists and is owned by a target user; set is complete
  SELECT count(*) INTO n FROM agents a JOIN fx_agents f ON f.id = a.id
   WHERE a.owner_id IN (SELECT id FROM fx_users);
  IF n <> 13 THEN RAISE EXCEPTION 'expected 13 test agents, verified %', n; END IF;
  SELECT count(*) INTO n FROM agents WHERE owner_id IN (SELECT id FROM fx_users)
   AND id NOT IN (SELECT id FROM fx_agents);
  IF n <> 0 THEN RAISE EXCEPTION '% unlisted agents owned by test users', n; END IF;

  SELECT count(*) INTO n FROM teams t JOIN fx_teams f ON f.id = t.id
   WHERE t.owner_id IN (SELECT id FROM fx_users);
  IF n <> 1 THEN RAISE EXCEPTION 'expected 1 test team, verified %', n; END IF;

  -- no link to genuine data
  SELECT count(*) INTO n FROM team_members
   WHERE team_id IN (SELECT id FROM fx_teams) AND user_id NOT IN (SELECT id FROM fx_users);
  IF n <> 0 THEN RAISE EXCEPTION 'test team has % genuine members', n; END IF;
  SELECT count(*) INTO n FROM team_members
   WHERE user_id IN (SELECT id FROM fx_users) AND team_id NOT IN (SELECT id FROM fx_teams);
  IF n <> 0 THEN RAISE EXCEPTION 'test users belong to % genuine teams', n; END IF;
  SELECT count(*) INTO n FROM executions
   WHERE (user_id IN (SELECT id FROM fx_users)) <> (agent_id IN (SELECT id FROM fx_agents));
  IF n <> 0 THEN RAISE EXCEPTION '% executions cross test/genuine boundary', n; END IF;
  SELECT count(*) INTO n FROM audit_logs
   WHERE team_id IN (SELECT id FROM fx_teams)
     AND (actor_user_id IS NULL OR actor_user_id NOT IN (SELECT id FROM fx_users));
  IF n <> 0 THEN RAISE EXCEPTION '% audit rows on test team by other actors', n; END IF;

  -- financial / workflow / security rows must not exist (never deleted here)
  SELECT (SELECT count(*) FROM payment_transactions WHERE user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM subscriptions        WHERE user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM wallets              WHERE user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM revenue_records      WHERE developer_user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM revenue_shares       WHERE recipient_user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM c402_payment_channels WHERE user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM c402_usage_records   WHERE agent_id IN (SELECT id FROM fx_agents))
       + (SELECT count(*) FROM workflows            WHERE owner_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM workflow_executions  WHERE triggered_by_user_id IN (SELECT id FROM fx_users))
       + (SELECT count(*) FROM security_events      WHERE user_id IN (SELECT id FROM fx_users))
    INTO n;
  IF n <> 0 THEN RAISE EXCEPTION '% financial/workflow/security rows reference targets; aborting', n; END IF;
END $$;

-- ------------------------------------------------------------------- deletions
-- executions cascade to execution_steps, execution_logs, execution_metrics, execution_artifacts
DELETE FROM executions WHERE user_id IN (SELECT id FROM fx_users);
DELETE FROM audit_logs WHERE actor_user_id IN (SELECT id FROM fx_users);
-- agents cascade to versions, tools, reviews, favourites, publishing records
DELETE FROM agents WHERE id IN (SELECT id FROM fx_agents);
DELETE FROM workspaces WHERE owner_id IN (SELECT id FROM fx_users);
-- teams cascade to team_members, invitations
DELETE FROM teams WHERE id IN (SELECT id FROM fx_teams);
-- users cascade to profiles, sessions, refresh tokens, verification/reset tokens, preferences
DELETE FROM users WHERE id IN (SELECT id FROM fx_users);

SELECT 'remaining users' AS check, count(*) FROM users
UNION ALL SELECT 'remaining agents', count(*) FROM agents
UNION ALL SELECT 'remaining teams', count(*) FROM teams;

\if :{?apply}
  COMMIT;
  \echo 'APPLIED: test fixtures removed.'
\else
  ROLLBACK;
  \echo 'DRY RUN: rolled back. Re-run with -v apply=1 to apply.'
\endif
