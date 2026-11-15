ALTER TABLE anitos_communities DROP CONSTRAINT IF EXISTS anitos_communities_visibility_check;
ALTER TABLE anitos_communities ADD CONSTRAINT anitos_communities_visibility_check CHECK (visibility IN ('public','private','secret'));
ALTER TABLE anitos_communities DROP CONSTRAINT IF EXISTS anitos_communities_description_check;
ALTER TABLE anitos_communities ADD CONSTRAINT anitos_communities_description_check CHECK (char_length(description) <= 12000);
ALTER TABLE anitos_communities ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT '🌐';
CREATE INDEX IF NOT EXISTS anitos_communities_discoverable_idx
  ON anitos_communities(visibility,updated_at DESC)
  WHERE visibility IN ('public','private');
