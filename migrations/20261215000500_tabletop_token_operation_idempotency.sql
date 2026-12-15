ALTER TABLE anitos_tabletop_tokens
  ADD COLUMN IF NOT EXISTS creation_operation_id text;

CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_tokens_creation_operation_idx
  ON anitos_tabletop_tokens(creation_operation_id)
  WHERE creation_operation_id IS NOT NULL;
