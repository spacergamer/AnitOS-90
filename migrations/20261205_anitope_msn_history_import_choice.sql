-- EDWARD: a new device explicitly chooses whether its history is imported.
ALTER TABLE anitos_chat_device_pairings
  ADD COLUMN IF NOT EXISTS import_history boolean NOT NULL DEFAULT false;
