-- ANITOPE MSN group roles and invitation lifecycle.
ALTER TABLE anitos_chat_group_members
  DROP CONSTRAINT IF EXISTS anitos_chat_group_members_role_check;
ALTER TABLE anitos_chat_group_members
  ADD CONSTRAINT anitos_chat_group_members_role_check
  CHECK (role IN ('owner','moderator','member'));

CREATE TABLE IF NOT EXISTS anitos_chat_group_invitations (
  id text PRIMARY KEY,
  group_id text NOT NULL REFERENCES anitos_chat_groups(id) ON DELETE CASCADE,
  inviter_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  invitee_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (inviter_id <> invitee_id)
);

CREATE INDEX IF NOT EXISTS anitos_chat_group_invitations_inbox_idx
  ON anitos_chat_group_invitations(invitee_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS anitos_chat_group_invitations_group_idx
  ON anitos_chat_group_invitations(group_id,status,created_at DESC);
