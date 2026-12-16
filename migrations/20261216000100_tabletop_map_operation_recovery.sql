-- Durable idempotency records for map mutations that may be retried after a lost response.
CREATE TABLE IF NOT EXISTS anitos_tabletop_map_operations (
  actor_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  map_id text NOT NULL REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  operation_type text NOT NULL CHECK (operation_type IN ('object-movement')),
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, operation_id)
);

CREATE INDEX IF NOT EXISTS anitos_tabletop_map_operations_map_created_idx
  ON anitos_tabletop_map_operations(map_id, created_at DESC);

ALTER TABLE anitos_tabletop_map_operations ENABLE ROW LEVEL SECURITY;
