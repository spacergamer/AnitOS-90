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
  asset_id text NOT NULL REFERENCES anitos_tabletop_assets(id) ON DELETE RESTRICT,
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

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('anitos-tabletop-assets','anitos-tabletop-assets',false,10485760,ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=ARRAY['image/png','image/jpeg','image/webp'];