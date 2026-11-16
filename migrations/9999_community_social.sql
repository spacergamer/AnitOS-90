ALTER TABLE anitos_posts
  ADD COLUMN IF NOT EXISTS community_id text REFERENCES anitos_communities(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS anitos_posts_community_created_idx
  ON anitos_posts(community_id, created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_community_reports (
  id text PRIMARY KEY,
  reporter_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 80),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anitos_community_reports_created_idx
  ON anitos_community_reports(community_id, created_at DESC);
