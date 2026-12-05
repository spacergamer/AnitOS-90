-- EDWARD Account Vault: recovery enrollment verifier.
-- This is an HMAC verifier under the archive key, never the archive key itself.
ALTER TABLE anitos_chat_account_vaults
  ADD COLUMN IF NOT EXISTS recovery_verifier text;
