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
  tabletop_transmission_enabled boolean NOT NULL DEFAULT true,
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



-- ANITOPE TABLETOP: campaign-scoped maps, tile assets and map placements.
CREATE TABLE IF NOT EXISTS anitos_tabletop_maps (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  width integer NOT NULL DEFAULT 2400 CHECK (width BETWEEN 256 AND 16384),
  height integer NOT NULL DEFAULT 1600 CHECK (height BETWEEN 256 AND 16384),
  grid_enabled boolean NOT NULL DEFAULT true,
  grid_size integer NOT NULL DEFAULT 64 CHECK (grid_size BETWEEN 16 AND 512),
  grid_color text NOT NULL DEFAULT '#9aa0a6' CHECK (grid_color ~ '^#[0-9a-fA-F]{6}$'),
  background_color text NOT NULL DEFAULT '#ffffff' CHECK (background_color ~ '^#[0-9a-fA-F]{6}$'),
  rotation smallint NOT NULL DEFAULT 0 CHECK (rotation IN (0,90,180,270)),
  sort_order integer NOT NULL DEFAULT 0,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_maps_campaign_idx ON anitos_tabletop_maps(campaign_id,sort_order,created_at);

CREATE TABLE IF NOT EXISTS anitos_tabletop_layers (
  id text PRIMARY KEY,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  category text NOT NULL CHECK (category IN ('background','ground','wall','door','window','decoration','custom')),
  visible boolean NOT NULL DEFAULT true,
  locked boolean NOT NULL DEFAULT false,
  opacity numeric(4,3) NOT NULL DEFAULT 1 CHECK (opacity BETWEEN 0 AND 1),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_layers_map_idx ON anitos_tabletop_layers(map_id,sort_order);

CREATE TABLE IF NOT EXISTS anitos_tabletop_assets (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  category text NOT NULL CHECK (category IN ('background','ground','wall','door','window','decoration','custom')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/png','image/jpeg','image/webp')),
  file_size integer NOT NULL CHECK (file_size BETWEEN 1 AND 10485760),
  width integer NOT NULL CHECK (width BETWEEN 16 AND 4096),
  height integer NOT NULL CHECK (height BETWEEN 16 AND 4096),
  shape text NOT NULL DEFAULT 'square' CHECK (shape IN ('square','rectangle','circle','triangle','pentagon','hexagon','heptagon','octagon')),
  storage_path text NOT NULL UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_assets_campaign_category_idx ON anitos_tabletop_assets(campaign_id,category,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_tabletop_map_objects (
  id text PRIMARY KEY,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  layer_id text NOT NULL REFERENCES anitos_tabletop_layers(id) ON DELETE CASCADE,
  asset_id text REFERENCES anitos_tabletop_assets(id) ON DELETE RESTRICT,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  x double precision NOT NULL DEFAULT 0 CHECK (abs(x)<=100000),
  y double precision NOT NULL DEFAULT 0 CHECK (abs(y)<=100000),
  width integer NOT NULL CHECK (width BETWEEN 16 AND 4096),
  height integer NOT NULL CHECK (height BETWEEN 16 AND 4096),
  rotation smallint NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359),
  z_index integer NOT NULL DEFAULT 0 CHECK (z_index BETWEEN -10000 AND 10000),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_map_objects_map_z_idx ON anitos_tabletop_map_objects(map_id,z_index,created_at);
CREATE INDEX IF NOT EXISTS anitos_tabletop_map_objects_asset_idx ON anitos_tabletop_map_objects(asset_id);

ALTER TABLE anitos_tabletop_maps ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_layers ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_map_objects ENABLE ROW LEVEL SECURITY;




-- ANITOPE TABLETOP: sprites, placed character tokens and per-user cameras.
ALTER TABLE anitos_tabletop_maps
  ADD COLUMN IF NOT EXISTS camera_mode text NOT NULL DEFAULT 'individual'
    CHECK (camera_mode IN ('individual','fixed')),
  ADD COLUMN IF NOT EXISTS fixed_camera_x double precision NOT NULL DEFAULT 1200,
  ADD COLUMN IF NOT EXISTS fixed_camera_y double precision NOT NULL DEFAULT 800,
  ADD COLUMN IF NOT EXISTS fixed_camera_zoom numeric(5,3) NOT NULL DEFAULT 1
    CHECK (fixed_camera_zoom BETWEEN 0.08 AND 4);

CREATE TABLE IF NOT EXISTS anitos_tabletop_sprites (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  asset_id text NOT NULL UNIQUE REFERENCES anitos_tabletop_assets(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  default_width integer NOT NULL DEFAULT 64 CHECK (default_width BETWEEN 16 AND 4096),
  default_height integer NOT NULL DEFAULT 64 CHECK (default_height BETWEEN 16 AND 4096),
  collision_enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_sprites_campaign_idx ON anitos_tabletop_sprites(campaign_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_tabletop_tokens (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  sprite_id text NOT NULL REFERENCES anitos_tabletop_sprites(id) ON DELETE RESTRICT,
  character_id text REFERENCES anitos_characters(id) ON DELETE SET NULL,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 100),
  x double precision NOT NULL DEFAULT 0 CHECK (abs(x)<=100000),
  y double precision NOT NULL DEFAULT 0 CHECK (abs(y)<=100000),
  width integer NOT NULL DEFAULT 64 CHECK (width BETWEEN 16 AND 4096),
  height integer NOT NULL DEFAULT 64 CHECK (height BETWEEN 16 AND 4096),
  rotation smallint NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359),
  collision_enabled boolean NOT NULL DEFAULT true,
  blocks_movement boolean NOT NULL DEFAULT true,
  visibility_mode text NOT NULL DEFAULT 'everyone' CHECK (visibility_mode IN ('everyone','controller','selected')),
  visible_to_user_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(visible_to_user_ids)='array'),
  z_index integer NOT NULL DEFAULT 1000 CHECK (z_index BETWEEN 0 AND 10000),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_tokens_map_character_idx ON anitos_tabletop_tokens(map_id,character_id) WHERE character_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS anitos_tabletop_tokens_map_z_idx ON anitos_tabletop_tokens(map_id,z_index,created_at);
CREATE INDEX IF NOT EXISTS anitos_tabletop_tokens_campaign_idx ON anitos_tabletop_tokens(campaign_id,map_id);

CREATE TABLE IF NOT EXISTS anitos_tabletop_cameras (
  id text PRIMARY KEY,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  x double precision NOT NULL DEFAULT 1200,
  y double precision NOT NULL DEFAULT 800,
  zoom numeric(5,3) NOT NULL DEFAULT 1 CHECK (zoom BETWEEN 0.08 AND 4),
  target_token_id text REFERENCES anitos_tabletop_tokens(id) ON DELETE SET NULL,
  camera_mode text NOT NULL DEFAULT 'free' CHECK (camera_mode IN ('free','follow','fixed')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(map_id,user_id)
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_cameras_user_idx ON anitos_tabletop_cameras(user_id,map_id);

ALTER TABLE anitos_tabletop_sprites ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_cameras ENABLE ROW LEVEL SECURITY;


-- ANITOPE TABLETOP: campaign-scoped loot, inventories and declarative events.
CREATE TABLE IF NOT EXISTS anitos_tabletop_loot_containers (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  object_id text NOT NULL UNIQUE REFERENCES anitos_tabletop_map_objects(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  is_locked boolean NOT NULL DEFAULT false,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_loot_containers_map_idx
  ON anitos_tabletop_loot_containers(map_id,created_at);

CREATE TABLE IF NOT EXISTS anitos_tabletop_items (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description)<=500),
  item_type text NOT NULL DEFAULT 'misc' CHECK (item_type IN ('misc','weapon','armor','consumable','key','quest')),
  stackable boolean NOT NULL DEFAULT true,
  max_stack integer NOT NULL DEFAULT 99 CHECK (max_stack BETWEEN 1 AND 999),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_items_campaign_idx
  ON anitos_tabletop_items(campaign_id,name);

CREATE TABLE IF NOT EXISTS anitos_tabletop_container_items (
  container_id text NOT NULL REFERENCES anitos_tabletop_loot_containers(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES anitos_tabletop_items(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  PRIMARY KEY(container_id,item_id)
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_container_items_item_idx
  ON anitos_tabletop_container_items(item_id);

CREATE TABLE IF NOT EXISTS anitos_tabletop_inventories (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  character_id text REFERENCES anitos_characters(id) ON DELETE CASCADE,
  user_id text REFERENCES anitos_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((character_id IS NOT NULL)::integer + (user_id IS NOT NULL)::integer = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_inventory_character_idx
  ON anitos_tabletop_inventories(campaign_id,character_id) WHERE character_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_inventory_user_idx
  ON anitos_tabletop_inventories(campaign_id,user_id) WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS anitos_tabletop_inventory_items (
  inventory_id text NOT NULL REFERENCES anitos_tabletop_inventories(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES anitos_tabletop_items(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(inventory_id,item_id)
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_inventory_items_item_idx
  ON anitos_tabletop_inventory_items(item_id);

CREATE TABLE IF NOT EXISTS anitos_tabletop_events (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  object_id text NOT NULL UNIQUE REFERENCES anitos_tabletop_map_objects(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('door','window','teleport','trigger')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(config)='object'),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_events_map_idx
  ON anitos_tabletop_events(map_id,event_type);

ALTER TABLE anitos_tabletop_loot_containers ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_container_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_events ENABLE ROW LEVEL SECURITY;


-- ANITOPE TABLETOP: private audio library and per-map synchronized playback.
CREATE TABLE IF NOT EXISTS anitos_tabletop_audio_tracks (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  mime_type text NOT NULL CHECK (mime_type IN ('audio/mpeg','audio/wav','audio/ogg','audio/webm','audio/mp4','audio/aac')),
  file_size bigint NOT NULL CHECK (file_size BETWEEN 1 AND 20971520),
  duration_seconds numeric(10,3) NOT NULL DEFAULT 0 CHECK (duration_seconds BETWEEN 0 AND 86400),
  storage_path text NOT NULL UNIQUE,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_audio_tracks_campaign_idx
  ON anitos_tabletop_audio_tracks(campaign_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_tabletop_audio_playback (
  map_id text PRIMARY KEY REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  track_id text REFERENCES anitos_tabletop_audio_tracks(id) ON DELETE SET NULL,
  is_playing boolean NOT NULL DEFAULT false,
  position_seconds numeric(12,3) NOT NULL DEFAULT 0 CHECK (position_seconds BETWEEN 0 AND 86400),
  playback_started_at timestamptz,
  volume numeric(4,3) NOT NULL DEFAULT 0.7 CHECK (volume BETWEEN 0 AND 1),
  repeat_enabled boolean NOT NULL DEFAULT false,
  updated_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_audio_playback_campaign_idx
  ON anitos_tabletop_audio_playback(campaign_id);

ALTER TABLE anitos_tabletop_audio_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_audio_playback ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS anitos_tabletop_snapshots (
  campaign_id text PRIMARY KEY REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  updated_by text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_snapshots_updated_at_idx
  ON anitos_tabletop_snapshots(updated_at DESC);
ALTER TABLE anitos_tabletop_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE anitos_tabletop_snapshots FROM anon, authenticated;
