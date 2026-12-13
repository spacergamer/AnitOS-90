-- AnitOS '90: persistence for RGN, accounts, campaigns and character sheets.
-- The Node.js service also creates these tables automatically at startup.

CREATE TABLE IF NOT EXISTS anitos_state (
  id smallint PRIMARY KEY CHECK (id = 1),
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anitos_users (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('master','player')),
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  account_status text NOT NULL DEFAULT 'active',
  deactivated_at timestamptz,
  CONSTRAINT anitos_users_account_status_check CHECK (account_status IN ('active','deactivated') AND ((account_status='deactivated') = (deactivated_at IS NOT NULL))),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Keep existing installations aligned with the username-only account model.
ALTER TABLE anitos_users DROP COLUMN IF EXISTS email;
ALTER TABLE anitos_users DROP COLUMN IF EXISTS email_verified;
ALTER TABLE anitos_users DROP COLUMN IF EXISTS legacy_login_enabled;

CREATE TABLE IF NOT EXISTS anitos_sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_sessions_user_idx ON anitos_sessions(user_id);

CREATE TABLE IF NOT EXISTS anitos_campaigns (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  title text NOT NULL,
  join_code text NOT NULL UNIQUE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anitos_campaign_members (
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, user_id)
);

CREATE TABLE IF NOT EXISTS anitos_characters (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  assigned_player_id text REFERENCES anitos_users(id) ON DELETE SET NULL,
  name text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_characters_campaign_idx ON anitos_characters(campaign_id);
CREATE INDEX IF NOT EXISTS anitos_characters_assigned_idx ON anitos_characters(assigned_player_id);

CREATE TABLE IF NOT EXISTS anitos_user_settings (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{"appearance":{"crtEnabled":true},"home":{"summary":true,"dailyPhrase":true,"feed":true,"friends":true,"campaigns":true},"privacy":{"profileVisibility":"public","postsVisibility":"public","testimonialsVisibility":"public","friendsVisibility":"public","campaignsVisibility":"public","presenceVisibility":"friends","messagesFrom":"friends","friendRequestsFrom":"everyone","mentionsFrom":"everyone","trackProfileVisits":true}}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT anitos_user_settings_preferences_object CHECK (jsonb_typeof(preferences)='object')
);
CREATE TABLE IF NOT EXISTS anitos_profile_visitors (
  profile_user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  visitor_user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  visited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(profile_user_id,visitor_user_id),
  CHECK(profile_user_id<>visitor_user_id)
);
CREATE INDEX IF NOT EXISTS anitos_profile_visitors_recent_idx ON anitos_profile_visitors(profile_user_id,visited_at DESC);

CREATE TABLE IF NOT EXISTS anitos_user_mentions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  actor_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK(entity_type IN ('post','reply')),
  entity_id text NOT NULL,
  content_preview text NOT NULL DEFAULT '' CHECK(char_length(content_preview)<=240),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE(user_id,entity_type,entity_id),
  CHECK(user_id<>actor_id)
);
CREATE INDEX IF NOT EXISTS anitos_user_mentions_recent_idx ON anitos_user_mentions(user_id,created_at DESC);
