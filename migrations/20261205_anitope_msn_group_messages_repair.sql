-- Repair installations where the migration ledger says group support was applied,
-- but the underlying message table is absent. Safe to run repeatedly.
CREATE TABLE IF NOT EXISTS anitos_chat_group_messages (
  id text PRIMARY KEY,
  group_id text NOT NULL REFERENCES anitos_chat_groups(id) ON DELETE CASCADE,
  sender_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anitos_chat_group_messages_history_idx
  ON anitos_chat_group_messages(group_id,created_at DESC);
