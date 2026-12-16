-- Durable idempotency records for destructive map-object operations.
-- Object IDs intentionally are not foreign keys: the record must survive deletion.
CREATE TABLE IF NOT EXISTS anitos_tabletop_object_operations (
  actor_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  object_id text NOT NULL,
  expected_revision integer NOT NULL CHECK (expected_revision >= 1),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, operation_id)
);

CREATE INDEX IF NOT EXISTS anitos_tabletop_object_operations_map_created_idx
  ON anitos_tabletop_object_operations(map_id, created_at DESC);

ALTER TABLE anitos_tabletop_object_operations ENABLE ROW LEVEL SECURITY;
