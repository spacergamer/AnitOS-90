ALTER TABLE anitos_tabletop_cameras
  ADD COLUMN IF NOT EXISTS camera_mode text NOT NULL DEFAULT 'free'
    CHECK (camera_mode IN ('free','follow','fixed'));

-- Preserve maps that previously forced one fixed camera for every player.
INSERT INTO anitos_tabletop_cameras(id,map_id,user_id,x,y,zoom,camera_mode)
SELECT gen_random_uuid()::text,m.id,cm.user_id,m.fixed_camera_x,m.fixed_camera_y,m.fixed_camera_zoom,'fixed'
FROM anitos_tabletop_maps m
JOIN anitos_campaigns c ON c.id=m.campaign_id
JOIN anitos_campaign_members cm ON cm.campaign_id=c.id
WHERE m.camera_mode='fixed' AND cm.user_id<>c.owner_id
ON CONFLICT(map_id,user_id) DO UPDATE
SET x=EXCLUDED.x,y=EXCLUDED.y,zoom=EXCLUDED.zoom,camera_mode='fixed',updated_at=now();
