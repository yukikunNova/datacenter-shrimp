CREATE SCHEMA shrimp;
REVOKE ALL ON SCHEMA shrimp FROM PUBLIC;
CREATE TABLE shrimp.finishes (
  player_key text PRIMARY KEY CHECK (length(player_key) = 64),
  replay_key text UNIQUE NOT NULL CHECK (length(replay_key) = 64),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 12),
  seconds integer NOT NULL CHECK (seconds BETWEEN 1 AND 86400),
  shipped bigint NOT NULL CHECK (shipped >= 0),
  racks integer NOT NULL CHECK (racks > 0),
  tanks integer NOT NULL CHECK (tanks > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE shrimp.finishes FROM PUBLIC;
CREATE INDEX finishes_by_time ON shrimp.finishes(seconds, created_at);
