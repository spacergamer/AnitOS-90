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
  default_width integer NOT NULL DEFAULT 64 CHECK (default_width BETWEEN 16 AND 1024),
  default_height integer NOT NULL DEFAULT 64 CHECK (default_height BETWEEN 16 AND 1024),
  collision_enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_sprites_campaign_idx
  ON anitos_tabletop_sprites(campaign_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_tabletop_tokens (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  sprite_id text NOT NULL REFERENCES anitos_tabletop_sprites(id) ON DELETE RESTRICT,
  character_id text REFERENCES anitos_characters(id) ON DELETE SET NULL,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 100),
  x double precision NOT NULL DEFAULT 0 CHECK (abs(x)<=100000),
  y double precision NOT NULL DEFAULT 0 CHECK (abs(y)<=100000),
  width integer NOT NULL DEFAULT 64 CHECK (width BETWEEN 16 AND 1024),
  height integer NOT NULL DEFAULT 64 CHECK (height BETWEEN 16 AND 1024),
  rotation smallint NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359),
  collision_enabled boolean NOT NULL DEFAULT true,
  blocks_movement boolean NOT NULL DEFAULT true,
  visibility_mode text NOT NULL DEFAULT 'everyone'
    CHECK (visibility_mode IN ('everyone','controller','selected')),
  visible_to_user_ids jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(visible_to_user_ids)='array'),
  z_index integer NOT NULL DEFAULT 1000 CHECK (z_index BETWEEN 0 AND 10000),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_tokens_map_character_idx
  ON anitos_tabletop_tokens(map_id,character_id) WHERE character_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS anitos_tabletop_tokens_map_z_idx
  ON anitos_tabletop_tokens(map_id,z_index,created_at);
CREATE INDEX IF NOT EXISTS anitos_tabletop_tokens_campaign_idx
  ON anitos_tabletop_tokens(campaign_id,map_id);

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
CREATE INDEX IF NOT EXISTS anitos_tabletop_cameras_user_idx
  ON anitos_tabletop_cameras(user_id,map_id);

ALTER TABLE anitos_tabletop_sprites ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_cameras ENABLE ROW LEVEL SECURITY;
