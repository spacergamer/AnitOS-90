CREATE TABLE IF NOT EXISTS anitos_community_invitations (
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  invited_by text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id,user_id)
);

CREATE INDEX IF NOT EXISTS anitos_community_invitations_user_idx
  ON anitos_community_invitations(user_id,status,created_at DESC);
