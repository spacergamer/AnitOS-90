CREATE TABLE IF NOT EXISTS anitos_mail_updates (
  id text PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('site','account')),
  title varchar(120) NOT NULL,
  content text NOT NULL,
  author_name text NOT NULL,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_mail_updates_created_idx
  ON anitos_mail_updates(created_at DESC);
