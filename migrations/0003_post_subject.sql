ALTER TABLE anitos_posts ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT '';
ALTER TABLE anitos_posts DROP CONSTRAINT IF EXISTS anitos_posts_subject_length_check;
ALTER TABLE anitos_posts ADD CONSTRAINT anitos_posts_subject_length_check CHECK (char_length(subject) <= 50);
