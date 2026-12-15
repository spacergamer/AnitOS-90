ALTER TABLE anitos_tabletop_tokens
  ADD COLUMN IF NOT EXISTS creation_operation_id text;

-- PostgreSQL unique indexes already allow multiple NULL values; keep the
-- index non-partial so INSERT ... ON CONFLICT can infer it reliably.
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_tokens_creation_operation_idx
  ON anitos_tabletop_tokens(creation_operation_id);
