ALTER TABLE anitos_post_replies
  ADD COLUMN IF NOT EXISTS parent_reply_id text REFERENCES anitos_post_replies(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS anitos_post_replies_parent_idx
  ON anitos_post_replies(post_id, parent_reply_id, created_at);

CREATE TABLE IF NOT EXISTS anitos_reply_reactions (
  reply_id text NOT NULL REFERENCES anitos_post_replies(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(reply_id, user_id)
);

CREATE TABLE IF NOT EXISTS anitos_profile_testimonials (
  id text PRIMARY KEY,
  profile_user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (profile_user_id <> author_id)
);

CREATE INDEX IF NOT EXISTS anitos_profile_testimonials_profile_idx
  ON anitos_profile_testimonials(profile_user_id, created_at DESC);
