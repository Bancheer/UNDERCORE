CREATE TABLE campaign_statistics (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES campaigns (id) ON DELETE RESTRICT,
  date        DATE NOT NULL, -- reporting day in UTC
  impressions BIGINT NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks      BIGINT NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  conversions BIGINT NOT NULL DEFAULT 0 CHECK (conversions >= 0),
  spend       NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (spend >= 0),
  revenue     NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (revenue >= 0),
  data_source TEXT NOT NULL CHECK (data_source IN ('manual', 'mock', 'binom')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- One row per campaign and day: a repeated synchronization cannot double the spend.
  -- The index behind this constraint also serves the history of one campaign.
  CONSTRAINT campaign_statistics_campaign_date_key UNIQUE (campaign_id, date)
);

CREATE INDEX campaign_statistics_date_idx ON campaign_statistics (date);
