-- Solicitações públicas recebidas pela equipe de suporte.
CREATE TABLE IF NOT EXISTS anitos_support_requests (
  id text PRIMARY KEY,
  name varchar(80) NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  email varchar(254) NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  subject varchar(120) NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS anitos_support_requests_created_idx
  ON anitos_support_requests(created_at DESC, id DESC);
