ALTER TABLE anitos_reply_reactions
  ADD COLUMN IF NOT EXISTS reaction text NOT NULL DEFAULT 'smile';

CREATE INDEX IF NOT EXISTS anitos_reply_reactions_reply_reaction_idx
  ON anitos_reply_reactions(reply_id, reaction);
