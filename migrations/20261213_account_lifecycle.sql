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

-- Preserve moderation audit records when the actor permanently deletes their account.
ALTER TABLE anitos_moderation_actions
  ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE anitos_moderation_actions
  DROP CONSTRAINT IF EXISTS anitos_moderation_actions_actor_id_fkey;
ALTER TABLE anitos_moderation_actions
  ADD CONSTRAINT anitos_moderation_actions_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES anitos_users(id) ON DELETE SET NULL;
