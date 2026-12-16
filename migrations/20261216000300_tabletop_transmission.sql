-- Campaign-level switch controlling whether the tabletop is exposed to Room participants.
-- Existing campaigns keep the current behavior: transmission enabled.
ALTER TABLE anitos_campaigns
  ADD COLUMN IF NOT EXISTS tabletop_transmission_enabled boolean NOT NULL DEFAULT true;
