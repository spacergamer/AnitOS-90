ALTER TABLE anitos_tabletop_layers
  ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='anitos_tabletop_layers_revision_positive'
      AND conrelid='anitos_tabletop_layers'::regclass
  ) THEN
    ALTER TABLE anitos_tabletop_layers
      ADD CONSTRAINT anitos_tabletop_layers_revision_positive CHECK (revision >= 1);
  END IF;
END $$;
