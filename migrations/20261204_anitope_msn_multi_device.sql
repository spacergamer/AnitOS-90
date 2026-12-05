-- ANITOPE MSN: identidades por dispositivo e envelopes E2EE auxiliares.
-- O protocolo legado (mensagens privadas v1 e grupos v2) permanece intacto.
CREATE TABLE IF NOT EXISTS anitos_chat_devices (
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  label text NOT NULL DEFAULT 'Dispositivo',
  public_jwk jsonb NOT NULL,
  signing_jwk jsonb,
  fingerprint text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY (user_id, device_id),
  CHECK (char_length(device_id) BETWEEN 1 AND 128),
  CHECK (char_length(label) BETWEEN 1 AND 80),
  CHECK ((status='revoked') = (revoked_at IS NOT NULL))
);

-- A identidade antiga da conta é preservada como o dispositivo primário legado.
INSERT INTO anitos_chat_devices(user_id,device_id,label,public_jwk,signing_jwk,fingerprint)
SELECT user_id,'legacy-primary','Dispositivo original',public_jwk,signing_jwk,fingerprint
FROM anitos_chat_keys
ON CONFLICT (user_id,device_id) DO NOTHING;

CREATE INDEX IF NOT EXISTS anitos_chat_devices_active_idx
  ON anitos_chat_devices(user_id,status,last_seen_at DESC);

CREATE TABLE IF NOT EXISTS anitos_chat_device_pairings (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  public_jwk jsonb NOT NULL,
  signing_jwk jsonb NOT NULL,
  fingerprint text NOT NULL CHECK (char_length(fingerprint)=64),
  label text NOT NULL DEFAULT 'Novo dispositivo',
  nonce text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  approved_by_device_id text,
  new_device_id text,
  approval_signature text,
  encrypted_transfer jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  FOREIGN KEY (user_id,approved_by_device_id)
    REFERENCES anitos_chat_devices(user_id,device_id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id,new_device_id)
    REFERENCES anitos_chat_devices(user_id,device_id) ON DELETE RESTRICT,
  CHECK (expires_at > created_at),
  CHECK ((status='approved') = (approved_at IS NOT NULL)),
  CHECK ((status='approved') = (approved_by_device_id IS NOT NULL)),
  CHECK ((status='approved') = (new_device_id IS NOT NULL)),
  CHECK (status<>'approved' OR (approval_signature IS NOT NULL AND encrypted_transfer IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS anitos_chat_device_pairings_user_created_idx
  ON anitos_chat_device_pairings(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS anitos_chat_device_pairings_expiry_idx
  ON anitos_chat_device_pairings(status,expires_at);

-- Reenvelopes individuais: o servidor armazena somente ciphertext e metadados.
CREATE TABLE IF NOT EXISTS anitos_chat_message_device_envelopes (
  message_id text NOT NULL REFERENCES anitos_chat_messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  device_id text NOT NULL,
  envelope jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id,device_id),
  FOREIGN KEY (user_id,device_id)
    REFERENCES anitos_chat_devices(user_id,device_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anitos_chat_message_device_envelopes_device_idx
  ON anitos_chat_message_device_envelopes(user_id,device_id,message_id);

-- Ensure the legacy group-message table exists before creating its FK sidecar.
-- This also repairs databases whose migration ledger is ahead of their actual schema.
CREATE TABLE IF NOT EXISTS anitos_chat_group_messages (
  id text PRIMARY KEY,
  group_id text NOT NULL REFERENCES anitos_chat_groups(id) ON DELETE CASCADE,
  sender_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_chat_group_messages_history_idx
  ON anitos_chat_group_messages(group_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_chat_group_message_device_envelopes (
  message_id text NOT NULL REFERENCES anitos_chat_group_messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  device_id text NOT NULL,
  envelope jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id,device_id),
  FOREIGN KEY (user_id,device_id)
    REFERENCES anitos_chat_devices(user_id,device_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anitos_chat_group_message_device_envelopes_device_idx
  ON anitos_chat_group_message_device_envelopes(user_id,device_id,message_id);
