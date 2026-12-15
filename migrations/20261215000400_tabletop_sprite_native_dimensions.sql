ALTER TABLE anitos_tabletop_sprites
  DROP CONSTRAINT IF EXISTS anitos_tabletop_sprites_default_width_check,
  DROP CONSTRAINT IF EXISTS anitos_tabletop_sprites_default_height_check;

ALTER TABLE anitos_tabletop_sprites
  ADD CONSTRAINT anitos_tabletop_sprites_default_width_check CHECK (default_width BETWEEN 16 AND 4096),
  ADD CONSTRAINT anitos_tabletop_sprites_default_height_check CHECK (default_height BETWEEN 16 AND 4096);

ALTER TABLE anitos_tabletop_tokens
  DROP CONSTRAINT IF EXISTS anitos_tabletop_tokens_width_check,
  DROP CONSTRAINT IF EXISTS anitos_tabletop_tokens_height_check;

ALTER TABLE anitos_tabletop_tokens
  ADD CONSTRAINT anitos_tabletop_tokens_width_check CHECK (width BETWEEN 16 AND 4096),
  ADD CONSTRAINT anitos_tabletop_tokens_height_check CHECK (height BETWEEN 16 AND 4096);
