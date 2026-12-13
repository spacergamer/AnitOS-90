CREATE TABLE IF NOT EXISTS anitos_user_settings (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{"appearance":{"crtEnabled":true},"home":{"summary":true,"dailyPhrase":true,"feed":true,"friends":true,"campaigns":true}}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT anitos_user_settings_preferences_object CHECK (jsonb_typeof(preferences)='object')
);
