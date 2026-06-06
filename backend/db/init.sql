-- Snipp schema. Applied by the Postgres container on first boot (docker-compose mounts
-- this into /docker-entrypoint-initdb.d). The app also runs an idempotent create_all on
-- startup, which no-ops when these tables already exist.

CREATE TABLE IF NOT EXISTS links (
    id          BIGSERIAL PRIMARY KEY,
    short_code  VARCHAR(16) UNIQUE,
    long_url    TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_links_short_code ON links (short_code);

CREATE TABLE IF NOT EXISTS clicks (
    id           BIGSERIAL PRIMARY KEY,
    link_id      BIGINT NOT NULL REFERENCES links (id) ON DELETE CASCADE,
    clicked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    referrer     TEXT,
    user_agent   TEXT,
    device_type  VARCHAR(16)
);
CREATE INDEX IF NOT EXISTS ix_clicks_link_id ON clicks (link_id);
