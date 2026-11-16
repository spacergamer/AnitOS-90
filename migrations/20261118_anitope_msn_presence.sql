-- Presença compartilhada do ANITOPE MSN.
ALTER TABLE anitos_chat_presence
  ADD COLUMN IF NOT EXISTS presence_status text NOT NULL DEFAULT 'available';
ALTER TABLE anitos_chat_presence
  DROP CONSTRAINT IF EXISTS anitos_chat_presence_status_check;
ALTER TABLE anitos_chat_presence
  ADD CONSTRAINT anitos_chat_presence_status_check
  CHECK (presence_status IN ('available','away','gaming','busy','dnd','invisible'));
