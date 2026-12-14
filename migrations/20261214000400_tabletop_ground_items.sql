CREATE TABLE IF NOT EXISTS anitos_tabletop_ground_items (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  object_id text NOT NULL UNIQUE REFERENCES anitos_tabletop_map_objects(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES anitos_tabletop_items(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_ground_items_map_idx ON anitos_tabletop_ground_items(map_id,created_at);
ALTER TABLE anitos_tabletop_ground_items ENABLE ROW LEVEL SECURITY;
