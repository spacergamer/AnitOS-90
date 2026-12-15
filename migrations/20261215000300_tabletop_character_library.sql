ALTER TABLE anitos_tabletop_sprites
  ADD COLUMN IF NOT EXISTS character_id text REFERENCES anitos_characters(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS anitos_tabletop_sprites_character_idx
  ON anitos_tabletop_sprites(campaign_id,character_id);
ALTER TABLE anitos_tabletop_sprites
  ADD COLUMN IF NOT EXISTS is_character boolean NOT NULL DEFAULT false;
