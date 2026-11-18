CREATE TABLE IF NOT EXISTS anitos_chat_groups (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 240),
  owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anitos_chat_group_members (
  group_id text NOT NULL REFERENCES anitos_chat_groups(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id,user_id)
);

CREATE INDEX IF NOT EXISTS anitos_chat_group_members_user_idx
  ON anitos_chat_group_members(user_id,joined_at DESC);
