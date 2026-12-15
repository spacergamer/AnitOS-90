ALTER TABLE anitos_tabletop_map_objects
  ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1
  CHECK (revision >= 1);

-- Existing objects begin at revision 1. Every successful conditional update
-- increments the revision in the same SQL statement that persists the change.
