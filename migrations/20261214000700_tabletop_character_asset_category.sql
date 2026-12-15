-- Keep character artwork in the shared private storage backend while separating it
-- from the tile taxonomy and tile editor library.
ALTER TABLE anitos_tabletop_assets
  DROP CONSTRAINT IF EXISTS anitos_tabletop_assets_category_check;
ALTER TABLE anitos_tabletop_assets
  ADD CONSTRAINT anitos_tabletop_assets_category_check
  CHECK (category IN ('background','ground','wall','door','window','decoration','custom','character'));
CREATE INDEX IF NOT EXISTS anitos_tabletop_assets_campaign_character_idx
  ON anitos_tabletop_assets(campaign_id,created_at DESC)
  WHERE category='character';
