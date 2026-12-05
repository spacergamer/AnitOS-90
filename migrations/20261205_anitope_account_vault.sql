-- EDWARD Account Vault: account-scoped archive key metadata and opaque ciphertext envelopes.
-- The server never receives the archive key, recovery secret, or plaintext message keys.
CREATE TABLE IF NOT EXISTS anitos_chat_account_vaults (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  vault_version smallint NOT NULL DEFAULT 1 CHECK (vault_version = 1),
  current_key_version integer NOT NULL CHECK (current_key_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Each key epoch has an independent recovery wrap. Old epochs remain available
-- for messages archived before a device revocation/rotation.
CREATE TABLE IF NOT EXISTS anitos_chat_account_vault_key_versions (
  user_id text NOT NULL REFERENCES anitos_chat_account_vaults(user_id) ON DELETE CASCADE,
  key_version integer NOT NULL CHECK (key_version > 0),
  recovery_wrap jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key_version)
);

ALTER TABLE anitos_chat_account_vaults
  DROP CONSTRAINT IF EXISTS anitos_chat_account_vaults_current_key_fk;
ALTER TABLE anitos_chat_account_vaults
  ADD CONSTRAINT anitos_chat_account_vaults_current_key_fk
  FOREIGN KEY (user_id, current_key_version)
  REFERENCES anitos_chat_account_vault_key_versions(user_id, key_version)
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE IF NOT EXISTS anitos_chat_account_vault_device_envelopes (
  user_id text NOT NULL,
  device_id text NOT NULL,
  key_version integer NOT NULL,
  envelope jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id, key_version),
  FOREIGN KEY (user_id) REFERENCES anitos_chat_account_vaults(user_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, device_id)
    REFERENCES anitos_chat_devices(user_id, device_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, key_version)
    REFERENCES anitos_chat_account_vault_key_versions(user_id, key_version) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anitos_chat_account_vault_device_envelopes_lookup_idx
  ON anitos_chat_account_vault_device_envelopes(user_id, key_version, device_id);

-- One account-specific envelope per message and key epoch. A DM can therefore
-- have separate archive envelopes for each participant's own account vault.
CREATE TABLE IF NOT EXISTS anitos_chat_message_archive_envelopes (
  message_id text NOT NULL REFERENCES anitos_chat_messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  key_version integer NOT NULL,
  envelope jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, key_version),
  FOREIGN KEY (user_id, key_version)
    REFERENCES anitos_chat_account_vault_key_versions(user_id, key_version) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anitos_chat_message_archive_envelopes_account_idx
  ON anitos_chat_message_archive_envelopes(user_id, key_version, message_id);

CREATE TABLE IF NOT EXISTS anitos_chat_group_message_archive_envelopes (
  message_id text NOT NULL REFERENCES anitos_chat_group_messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  key_version integer NOT NULL,
  envelope jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, key_version),
  FOREIGN KEY (user_id, key_version)
    REFERENCES anitos_chat_account_vault_key_versions(user_id, key_version) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anitos_chat_group_message_archive_envelopes_account_idx
  ON anitos_chat_group_message_archive_envelopes(user_id, key_version, message_id);
