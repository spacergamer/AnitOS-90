-- Mensagens privadas do CORREIO. A leitura e o acesso são sempre delimitados pelo destinatário.
CREATE TABLE IF NOT EXISTS anitos_private_messages (
  id text PRIMARY KEY,
  recipient_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  sender_id text REFERENCES anitos_users(id) ON DELETE SET NULL,
  title varchar(120) NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 120000),
  message_type text NOT NULL DEFAULT 'general' CHECK (message_type IN ('general','account','security')),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS anitos_private_messages_recipient_created_idx
  ON anitos_private_messages(recipient_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS anitos_private_messages_unread_idx
  ON anitos_private_messages(recipient_id, created_at DESC)
  WHERE read_at IS NULL;

-- Metadados para evolução administrativa sem alterar o conteúdo dos comunicados existentes.
ALTER TABLE anitos_mail_updates ADD COLUMN IF NOT EXISTS edited_at timestamptz;
