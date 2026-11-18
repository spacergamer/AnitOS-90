CREATE TABLE IF NOT EXISTS anitos_chat_global_messages (
  id text PRIMARY KEY,
  sender_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  style jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anitos_chat_global_messages_created_idx
  ON anitos_chat_global_messages(created_at DESC);
