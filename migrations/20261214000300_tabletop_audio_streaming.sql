CREATE TABLE IF NOT EXISTS anitos_tabletop_audio_tracks (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  mime_type text NOT NULL CHECK (mime_type IN ('audio/mpeg','audio/wav','audio/ogg','audio/webm','audio/mp4','audio/aac')),
  file_size bigint NOT NULL CHECK (file_size BETWEEN 1 AND 20971520),
  duration_seconds numeric(10,3) NOT NULL DEFAULT 0 CHECK (duration_seconds BETWEEN 0 AND 86400),
  storage_path text NOT NULL UNIQUE,
  created_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_audio_tracks_campaign_idx
  ON anitos_tabletop_audio_tracks(campaign_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_tabletop_audio_playback (
  map_id text PRIMARY KEY REFERENCES anitos_tabletop_maps(id) ON DELETE CASCADE,
  campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
  track_id text REFERENCES anitos_tabletop_audio_tracks(id) ON DELETE SET NULL,
  is_playing boolean NOT NULL DEFAULT false,
  position_seconds numeric(12,3) NOT NULL DEFAULT 0 CHECK (position_seconds BETWEEN 0 AND 86400),
  playback_started_at timestamptz,
  volume numeric(4,3) NOT NULL DEFAULT 0.7 CHECK (volume BETWEEN 0 AND 1),
  repeat_enabled boolean NOT NULL DEFAULT false,
  updated_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_tabletop_audio_playback_campaign_idx
  ON anitos_tabletop_audio_playback(campaign_id);

ALTER TABLE anitos_tabletop_audio_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE anitos_tabletop_audio_playback ENABLE ROW LEVEL SECURITY;
