-- Reversible account lifecycle state, separate from moderation penalties.
ALTER TABLE anitos_users
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active';
ALTER TABLE anitos_users
  ADD COLUMN IF NOT EXISTS deactivated_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='anitos_users_account_status_check'
      AND conrelid='anitos_users'::regclass
  ) THEN
    ALTER TABLE anitos_users
      ADD CONSTRAINT anitos_users_account_status_check
      CHECK (
        account_status IN ('active','deactivated')
        AND ((account_status='deactivated') = (deactivated_at IS NOT NULL))
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS anitos_users_active_account_idx
  ON anitos_users(id)
  WHERE account_status='active';
