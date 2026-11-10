-- Relacionamentos sociais entre contas ANITOPE.
-- Um único registro por par de usuários; user_id_1 sempre é o menor ID.
CREATE TABLE IF NOT EXISTS friendships (
  user_id_1 text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  user_id_2 text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending','accepted','blocked')),
  requested_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  blocked_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id_1,user_id_2),
  CONSTRAINT friendships_distinct_users CHECK (user_id_1 <> user_id_2),
  CONSTRAINT friendships_requester_in_pair CHECK (requested_by IS NULL OR requested_by IN (user_id_1,user_id_2)),
  CONSTRAINT friendships_blocker_in_pair CHECK (blocked_by IS NULL OR blocked_by IN (user_id_1,user_id_2)),
  CONSTRAINT friendships_status_metadata CHECK (
    (status='pending' AND requested_by IS NOT NULL AND blocked_by IS NULL) OR
    (status='accepted' AND requested_by IS NULL AND blocked_by IS NULL) OR
    (status='blocked' AND blocked_by IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS friendships_user1_status_idx ON friendships(user_id_1,status);
CREATE INDEX IF NOT EXISTS friendships_user2_status_idx ON friendships(user_id_2,status);
CREATE INDEX IF NOT EXISTS friendships_pending_receiver_idx ON friendships(user_id_2,requested_by) WHERE status='pending';
