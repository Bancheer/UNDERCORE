CREATE TABLE activity_logs (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- NULL when the action was performed by the system
  user_id     BIGINT REFERENCES users (id) ON DELETE RESTRICT,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('campaign', 'source', 'user', 'integration', 'settings')),
  -- Points to different tables depending on entity_type, so it cannot be a foreign key
  entity_id   BIGINT NOT NULL,
  -- The name at the moment of the action: history does not change after a rename
  entity_name TEXT NOT NULL,
  details     JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX activity_logs_created_idx ON activity_logs (created_at DESC);
CREATE INDEX activity_logs_entity_idx
  ON activity_logs (entity_type, entity_id, created_at DESC);
