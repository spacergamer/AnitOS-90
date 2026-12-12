-- Converte as enquetes existentes em publicações do Fórum sem perder votos.
ALTER TABLE anitos_community_polls
  ADD COLUMN IF NOT EXISTS post_id text,
  ADD COLUMN IF NOT EXISTS question_image text;

INSERT INTO anitos_posts(id,user_id,subject,content,visibility,community_id,created_at)
SELECT 'community-poll-' || p.id,p.author_id,'Enquete',' ','public',p.community_id,p.created_at
FROM anitos_community_polls p
WHERE p.post_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM anitos_posts existing
    WHERE existing.id='community-poll-' || p.id
  );

UPDATE anitos_community_polls p
SET post_id='community-poll-' || p.id
WHERE p.post_id IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='anitos_community_polls_post_id_fkey'
  ) THEN
    ALTER TABLE anitos_community_polls
      ADD CONSTRAINT anitos_community_polls_post_id_fkey
      FOREIGN KEY(post_id) REFERENCES anitos_posts(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS anitos_community_polls_post_id_idx
  ON anitos_community_polls(post_id)
  WHERE post_id IS NOT NULL;
