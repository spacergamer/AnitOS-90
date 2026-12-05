-- Keep the latest observed network address per registered E2EE device.
ALTER TABLE anitos_chat_devices
  ADD COLUMN IF NOT EXISTS last_ip text;
