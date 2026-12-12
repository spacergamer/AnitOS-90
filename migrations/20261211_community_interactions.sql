CREATE TABLE IF NOT EXISTS anitos_community_polls (
  id text PRIMARY KEY,
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  question varchar(300) NOT NULL CHECK (char_length(question) BETWEEN 3 AND 300),
  options jsonb NOT NULL CHECK (jsonb_typeof(options)='array' AND jsonb_array_length(options) BETWEEN 2 AND 20),
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_community_polls_created_idx ON anitos_community_polls(community_id,created_at DESC);

CREATE TABLE IF NOT EXISTS anitos_community_poll_votes (
  poll_id text NOT NULL REFERENCES anitos_community_polls(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  option_index smallint NOT NULL CHECK (option_index>=0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id,user_id)
);
CREATE INDEX IF NOT EXISTS anitos_community_poll_votes_poll_idx ON anitos_community_poll_votes(poll_id,option_index);

CREATE TABLE IF NOT EXISTS anitos_community_events (
  id text PRIMARY KEY,
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  creator_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description)<=2000),
  starts_at timestamptz NOT NULL,
  location varchar(180) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anitos_community_events_starts_idx ON anitos_community_events(community_id,starts_at);

CREATE TABLE IF NOT EXISTS anitos_community_event_attendees (
  event_id text NOT NULL REFERENCES anitos_community_events(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('going','interested')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id,user_id)
);
CREATE INDEX IF NOT EXISTS anitos_community_event_attendees_status_idx ON anitos_community_event_attendees(event_id,status);

CREATE TABLE IF NOT EXISTS anitos_community_testimonials (
  id text PRIMARY KEY,
  community_id text NOT NULL REFERENCES anitos_communities(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
  content varchar(1000) NOT NULL CHECK (char_length(content) BETWEEN 3 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id,author_id)
);
CREATE INDEX IF NOT EXISTS anitos_community_testimonials_created_idx ON anitos_community_testimonials(community_id,created_at DESC);
