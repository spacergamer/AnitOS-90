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
