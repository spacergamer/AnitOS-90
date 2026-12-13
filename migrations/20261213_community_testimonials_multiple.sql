-- Etapa 5 — permite vários depoimentos do mesmo autor na mesma comunidade.
-- Preserva todos os registros existentes; remove somente a restrição de unicidade
-- que fazia a API substituir o depoimento anterior do mesmo autor.
ALTER TABLE anitos_community_testimonials
  DROP CONSTRAINT IF EXISTS anitos_community_testimonials_community_id_author_id_key;

-- Mantém a consulta cronológica eficiente sem impor unicidade por autor.
CREATE INDEX IF NOT EXISTS anitos_community_testimonials_created_idx
  ON anitos_community_testimonials(community_id,created_at DESC);
