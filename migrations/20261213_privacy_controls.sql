CREATE TABLE IF NOT EXISTS anitos_user_settings (
  user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{"appearance":{"crtEnabled":true},"home":{"summary":true,"dailyPhrase":true,"feed":true,"friends":true,"campaigns":true},"privacy":{"profileVisibility":"public","postsVisibility":"public","testimonialsVisibility":"public","friendsVisibility":"public","campaignsVisibility":"public","presenceVisibility":"friends","messagesFrom":"friends","friendRequestsFrom":"everyone","mentionsFrom":"everyone","trackProfileVisits":true}}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT anitos_user_settings_preferences_object CHECK (jsonb_typeof(preferences)='object')
);
ALTER TABLE anitos_user_settings ALTER COLUMN preferences SET DEFAULT '{"appearance":{"crtEnabled":true},"home":{"summary":true,"dailyPhrase":true,"feed":true,"friends":true,"campaigns":true},"privacy":{"profileVisibility":"public","postsVisibility":"public","testimonialsVisibility":"public","friendsVisibility":"public","campaignsVisibility":"public","presenceVisibility":"friends","messagesFrom":"friends","friendRequestsFrom":"everyone","trackProfileVisits":true}}'::jsonb;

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
