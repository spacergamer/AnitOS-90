-- EDWARD: preserve the user's explicit history-import choice per device.
ALTER TABLE anitos_chat_devices
  ADD COLUMN IF NOT EXISTS history_import_enabled boolean NOT NULL DEFAULT true;
