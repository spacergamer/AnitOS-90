CREATE TABLE IF NOT EXISTS anitos_tabletop_room_audio_playback (
  room_code text PRIMARY KEY,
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
CREATE INDEX IF NOT EXISTS anitos_tabletop_room_audio_campaign_idx
  ON anitos_tabletop_room_audio_playback(campaign_id);
ALTER TABLE anitos_tabletop_room_audio_playback ENABLE ROW LEVEL SECURITY;
