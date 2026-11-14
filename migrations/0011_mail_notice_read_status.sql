-- Permite controlar a leitura dos avisos de moderação dentro da caixa de entrada.
ALTER TABLE anitos_user_notices ADD COLUMN IF NOT EXISTS mail_read_at timestamptz;
CREATE INDEX IF NOT EXISTS anitos_user_notices_mail_inbox_idx
  ON anitos_user_notices(user_id,created_at DESC)
  WHERE notice_type IN ('moderation_warning','moderation_penalty');
