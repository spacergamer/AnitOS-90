ALTER TABLE anitos_tabletop_cameras
  ADD COLUMN IF NOT EXISTS camera_mode text NOT NULL DEFAULT 'free'
    CHECK (camera_mode IN ('free','follow','fixed'));
