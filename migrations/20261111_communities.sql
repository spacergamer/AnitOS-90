CREATE TABLE IF NOT EXISTS anitos_communities (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  category text NOT NULL,
  visibility text NOT NULL CHECK (visibility IN ('public','private')),
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_communities_public_created_idx
  ON anitos_communities(created_at DESC) WHERE visibility='public';
CREATE TABLE IF NOT EXISTS anitos_community_members (
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','moderator','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id,user_id)
);
CREATE INDEX IF NOT EXISTS anitos_community_members_user_idx
  ON anitos_community_members(user_id,joined_at DESC);
CREATE TABLE IF NOT EXISTS anitos_community_requests (
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id,user_id)
);
CREATE INDEX IF NOT EXISTS anitos_community_requests_pending_idx
  ON anitos_community_requests(community_id,created_at) WHERE status='pending';
