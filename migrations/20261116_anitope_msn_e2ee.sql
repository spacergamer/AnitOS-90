-- Mensagens diretas E2EE do ANITOPE MSN.
CREATE TABLE IF NOT EXISTS anitos_chat_keys (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  public_jwk jsonb NOT NULL,
  fingerprint text NOT NULL CHECK (char_length(fingerprint)=64),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS anitos_chat_messages (
  id text PRIMARY KEY,
  sender_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  recipient_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT anitos_chat_distinct_users CHECK(sender_id<>recipient_id)
);
CREATE INDEX IF NOT EXISTS anitos_chat_messages_pair_created_idx
  ON anitos_chat_messages(sender_id,recipient_id,created_at DESC);
CREATE INDEX IF NOT EXISTS anitos_chat_messages_recipient_created_idx
  ON anitos_chat_messages(recipient_id,created_at DESC);
CREATE TABLE IF NOT EXISTS anitos_chat_presence (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  last_seen timestamptz NOT NULL DEFAULT now()
);
