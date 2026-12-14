-- Persistent native text objects in ANITOPE TABLETOP.
ALTER TABLE anitos_tabletop_map_objects
  ALTER COLUMN asset_id DROP NOT NULL;

ALTER TABLE anitos_tabletop_map_objects
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(metadata)='object');

CREATE INDEX IF NOT EXISTS anitos_tabletop_map_objects_text_idx
  ON anitos_tabletop_map_objects(map_id,created_at)
  WHERE asset_id IS NULL;
