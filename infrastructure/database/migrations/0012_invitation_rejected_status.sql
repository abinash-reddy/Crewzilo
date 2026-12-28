-- 0012_invitation_rejected_status.sql
-- Adds 'rejected' to team_invitations.status CHECK constraint so recipients can explicitly reject invitations.

ALTER TABLE team_invitations
  DROP CONSTRAINT IF EXISTS team_invitations_status_check;

ALTER TABLE team_invitations
  ADD CONSTRAINT team_invitations_status_check
  CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'cancelled'));
