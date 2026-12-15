CREATE TABLE IF NOT EXISTS anitos_tabletop_audio_folders (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS anitos_tabletop_audio_folders_campaign_name_idx
  ON anitos_tabletop_audio_folders(campaign_id, lower(name));
ALTER TABLE anitos_tabletop_audio_tracks
  ADD COLUMN IF NOT EXISTS folder_id text REFERENCES anitos_tabletop_audio_folders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS anitos_tabletop_audio_tracks_folder_idx
  ON anitos_tabletop_audio_tracks(campaign_id,folder_id,created_at DESC);
