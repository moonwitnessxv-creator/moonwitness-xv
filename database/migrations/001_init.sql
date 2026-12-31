CREATE TABLE IF NOT EXISTS analyses (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT now(),
 payload jsonb NOT NULL,
 result jsonb NOT NULL
);
