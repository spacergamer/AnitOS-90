-- Assinatura digital das mensagens do ANITOPE MSN.
ALTER TABLE anitos_chat_keys ADD COLUMN IF NOT EXISTS signing_jwk jsonb;
