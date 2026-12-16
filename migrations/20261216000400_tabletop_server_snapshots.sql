CREATE TABLE IF NOT EXISTS anitos_tabletop_snapshots (
  campaign_id text PRIMARY KEY REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  updated_by text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anitos_tabletop_snapshots_updated_at_idx
  ON anitos_tabletop_snapshots(updated_at DESC);

ALTER TABLE anitos_tabletop_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE anitos_tabletop_snapshots FROM anon, authenticated;
