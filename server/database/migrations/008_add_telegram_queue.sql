-- A new type: an administrator gave a campaign to a media buyer
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'negative_profit', 'budget_exceeded', 'low_roi', 'sync_failed', 'sync_completed',
    'campaign_assigned'
  )
);

-- Messages wait here until Telegram accepts them. The alert and its message are saved in
-- one transaction, so a message is not lost when Telegram or the server is down.
CREATE TABLE telegram_messages (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- The same event is sent only once, no matter how many people see it in the interface
  dedupe_key      TEXT NOT NULL UNIQUE,
  -- What the message is about, for example negative_profit:433, without the day.
  -- Messages about the same thing are not sent too often.
  topic           TEXT NOT NULL,
  body            TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed')),
  attempts        INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at         TIMESTAMPTZ,

  CONSTRAINT telegram_messages_sent_matches_status
    CHECK ((status = 'sent') = (sent_at IS NOT NULL))
);

CREATE INDEX telegram_messages_topic_idx ON telegram_messages (topic, created_at DESC);
CREATE INDEX telegram_messages_queue_idx
  ON telegram_messages (next_attempt_at)
  WHERE status = 'pending';
