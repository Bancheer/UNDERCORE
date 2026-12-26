CREATE TABLE notifications (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  -- NULL for notifications that are not about a campaign, such as a failed sync
  campaign_id BIGINT REFERENCES campaigns (id) ON DELETE RESTRICT,
  type        TEXT NOT NULL CHECK (
    type IN ('negative_profit', 'budget_exceeded', 'low_roi', 'sync_failed', 'sync_completed')
  ),
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  -- Describes the event, for example negative_profit:433:2026-01-15
  dedupe_key  TEXT NOT NULL,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- The same event is reported to the same user only once
  CONSTRAINT notifications_user_dedupe_key UNIQUE (user_id, dedupe_key)
);

CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at DESC);
