-- Bloqueio é uma restrição sobre a amizade, não o cancelamento dela.
ALTER TABLE friendships
  ADD COLUMN IF NOT EXISTS previous_status text
  CHECK (previous_status IS NULL OR previous_status IN ('pending','accepted'));

-- Registros bloqueados antigos não guardavam o estado anterior.
-- Eles permanecem bloqueados; não presumimos que eram amizades.
