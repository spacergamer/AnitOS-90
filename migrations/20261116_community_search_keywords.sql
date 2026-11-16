ALTER TABLE anitos_communities
  ADD COLUMN IF NOT EXISTS search_keywords text[] NOT NULL DEFAULT '{}'::text[];

WITH words AS (
  SELECT
    c.id,
    regexp_split_to_table(
      translate(
        lower(regexp_replace(coalesce(c.name,'') || ' ' || coalesce(c.description,''), '<[^>]*>', ' ', 'g')),
        'áàãâäéèêëíìîïóòõôöúùûüç',
        'aaaaaeeeeiiiiooooouuuuc'
      ),
      '[^a-z0-9]+'
    ) AS keyword
  FROM anitos_communities c
),
filtered AS (
  SELECT DISTINCT id, keyword
  FROM words
  WHERE length(keyword) >= 3
    AND keyword !~ '^[0-9]+$'
    AND keyword <> ALL(ARRAY[
      'uma','uns','umas','dos','das','com','sem','sobre','entre','que','quem','qual','quais','como',
      'onde','quando','porque','para','por','mais','menos','muito','muita','muitos','muitas','tambem',
      'ainda','cada','todo','toda','todos','todas','este','esta','esse','essa','isso','isto','aqui',
      'ali','meu','minha','meus','minhas','sua','suas','seu','seus','ser','ter','tem','sao','foi',
      'nao','sim','the','and','for','with','from','this','that','you','your','are','was'
    ]::text[])
)
UPDATE anitos_communities c
SET search_keywords = COALESCE(
  (SELECT array_agg(keyword ORDER BY keyword) FROM (SELECT keyword FROM filtered f WHERE f.id=c.id ORDER BY keyword LIMIT 40) limited),
  '{}'::text[]
);

CREATE INDEX IF NOT EXISTS anitos_communities_search_keywords_idx
  ON anitos_communities USING GIN(search_keywords);
