CREATE TABLE IF NOT EXISTS anitos_profile_visitors (
  profile_user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  visitor_user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  visited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(profile_user_id,visitor_user_id),
  CHECK(profile_user_id<>visitor_user_id)
);
CREATE INDEX IF NOT EXISTS anitos_profile_visitors_recent_idx ON anitos_profile_visitors(profile_user_id,visited_at DESC);
