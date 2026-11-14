-- A categoria account antiga era global. Preserve o conteúdo como comunicado do site.
UPDATE anitos_mail_updates SET category='site' WHERE category='account';
ALTER TABLE anitos_mail_updates DROP CONSTRAINT IF EXISTS anitos_mail_updates_category_check;
ALTER TABLE anitos_mail_updates ADD CONSTRAINT anitos_mail_updates_category_check CHECK (category='site');
