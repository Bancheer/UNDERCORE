CREATE TABLE synchronization_logs (
  id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  integration_id       BIGINT NOT NULL REFERENCES integrations (id) ON DELETE RESTRICT,
  -- NULL when the run was started by the schedule
  triggered_by_user_id BIGINT REFERENCES users (id) ON DELETE RESTRICT,
  trigger_type         TEXT NOT NULL CHECK (trigger_type IN ('schedule', 'manual')),
  status               TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'success', 'failed')),
  records_processed    INTEGER NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  error_code           TEXT,
  error_message        TEXT,
  started_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at          TIMESTAMPTZ,

  CONSTRAINT synchronization_logs_finish_matches_status
    CHECK ((status = 'running') = (finished_at IS NULL)),
  CONSTRAINT synchronization_logs_finish_after_start CHECK (finished_at >= started_at)
);

-- A partial index covers only the rows that match WHERE. Finished runs are not limited,
-- but a second unfinished run of the same integration is rejected.
CREATE UNIQUE INDEX synchronization_logs_one_running_key
  ON synchronization_logs (integration_id)
  WHERE status = 'running';

CREATE INDEX synchronization_logs_history_idx
  ON synchronization_logs (integration_id, started_at DESC);
