-- Backgrounds belong to the map's Void presentation, not to the playable tile grid.
ALTER TABLE anitos_tabletop_maps
  ADD COLUMN IF NOT EXISTS background_asset_id text
  REFERENCES anitos_tabletop_assets(id) ON DELETE SET NULL;

-- Preserve the first previously placed Background as the map's new Void texture.
UPDATE anitos_tabletop_maps AS m
SET background_asset_id = (
  SELECT o.asset_id
  FROM anitos_tabletop_map_objects AS o
  JOIN anitos_tabletop_assets AS a ON a.id = o.asset_id
  WHERE o.map_id = m.id AND a.category = 'background'
  ORDER BY o.created_at, o.id
  LIMIT 1
)
WHERE m.background_asset_id IS NULL
  AND EXISTS (
    SELECT 1
    FROM anitos_tabletop_map_objects AS o
    JOIN anitos_tabletop_assets AS a ON a.id = o.asset_id
    WHERE o.map_id = m.id AND a.category = 'background'
  );

-- Remove Background placements and move any legacy text/other objects off the old Background layer.
DELETE FROM anitos_tabletop_map_objects AS o
USING anitos_tabletop_assets AS a
WHERE o.asset_id = a.id AND a.category = 'background';

UPDATE anitos_tabletop_map_objects AS o
SET layer_id = ground_layer.id
FROM anitos_tabletop_layers AS old_layer
JOIN anitos_tabletop_layers AS ground_layer
  ON ground_layer.map_id = old_layer.map_id AND ground_layer.category = 'ground'
WHERE o.layer_id = old_layer.id AND old_layer.category = 'background';

DELETE FROM anitos_tabletop_layers WHERE category = 'background';

-- A Door is half a grid cell wide and one full cell high, including 16px grids.
ALTER TABLE anitos_tabletop_map_objects
  DROP CONSTRAINT IF EXISTS anitos_tabletop_map_objects_width_check;

ALTER TABLE anitos_tabletop_map_objects
  ADD CONSTRAINT anitos_tabletop_map_objects_width_check CHECK (width BETWEEN 8 AND 4096);

UPDATE anitos_tabletop_map_objects AS o
SET width = GREATEST(8, ROUND(LEAST(m.grid_size, m.width, m.height) / 2.0)::integer),
    height = LEAST(m.grid_size, m.width, m.height),
    x = ROUND((o.x - LEAST(m.grid_size, m.width, m.height) / 4.0) / (LEAST(m.grid_size, m.width, m.height) / 2.0))
        * (LEAST(m.grid_size, m.width, m.height) / 2.0) + LEAST(m.grid_size, m.width, m.height) / 4.0,
    y = ROUND((o.y - LEAST(m.grid_size, m.width, m.height) / 2.0) / LEAST(m.grid_size, m.width, m.height))
        * LEAST(m.grid_size, m.width, m.height) + LEAST(m.grid_size, m.width, m.height) / 2.0
FROM anitos_tabletop_maps AS m, anitos_tabletop_assets AS a
WHERE o.map_id = m.id AND a.id = o.asset_id AND a.category = 'door';

