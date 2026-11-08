-- Preserve custom profile facts as a JSON array for every account.
ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_fields jsonb NOT NULL DEFAULT '[]'::jsonb;
UPDATE anitos_users SET profile_fields='[]'::jsonb WHERE profile_fields IS NULL OR jsonb_typeof(profile_fields)<>'array';
