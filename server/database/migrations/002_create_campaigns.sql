CREATE TABLE traffic_sources (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  archived_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX traffic_sources_name_key ON traffic_sources (lower(name));

CREATE TABLE integrations (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider              TEXT NOT NULL UNIQUE CHECK (provider IN ('mock', 'binom', 'telegram')),
  is_enabled            BOOLEAN NOT NULL DEFAULT false,
  connection_status     TEXT NOT NULL DEFAULT 'not_configured'
    CHECK (connection_status IN ('not_configured', 'connected', 'unavailable')),
  sync_interval_minutes INTEGER CHECK (sync_interval_minutes > 0),
  -- Public settings only. API keys live in environment variables of the server.
  config                JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(config) = 'object'),
  last_checked_at       TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The application cannot create integrations, so every database needs these rows.
-- They are part of the structure, not demo data. Telegram has nothing to synchronize.
INSERT INTO integrations (provider, sync_interval_minutes)
VALUES ('mock', 10), ('binom', 10), ('telegram', NULL);

CREATE TABLE campaigns (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name              TEXT NOT NULL CHECK (btrim(name) <> ''),
  status            TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'archived')),
  traffic_source_id BIGINT NOT NULL REFERENCES traffic_sources (id) ON DELETE RESTRICT,
  assigned_user_id  BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  country_code      CHAR(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  vertical          TEXT NOT NULL CHECK (btrim(vertical) <> ''),
  daily_budget      NUMERIC(14, 2) NOT NULL CHECK (daily_budget > 0),
  integration_id    BIGINT REFERENCES integrations (id) ON DELETE RESTRICT,
  external_id       TEXT,
  archived_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT campaigns_archive_matches_status
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  -- An external id means nothing without the system that issued it
  CONSTRAINT campaigns_external_reference_complete
    CHECK ((integration_id IS NULL) = (external_id IS NULL)),
  CONSTRAINT campaigns_external_reference_key UNIQUE (integration_id, external_id)
);

CREATE INDEX campaigns_assigned_user_status_idx ON campaigns (assigned_user_id, status);
CREATE INDEX campaigns_traffic_source_idx ON campaigns (traffic_source_id);

CREATE TABLE campaign_notes (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES campaigns (id) ON DELETE RESTRICT,
  author_id   BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  body        TEXT NOT NULL CHECK (btrim(body) <> '' AND length(body) <= 1000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX campaign_notes_campaign_idx ON campaign_notes (campaign_id, created_at DESC);
