-- Archiving a campaign and writing about it to the journal is one action.
-- With COMMIT both changes would be saved, with ROLLBACK neither of them is.
BEGIN;

UPDATE campaigns
SET status = 'archived', archived_at = now(), updated_at = now()
WHERE id = 433
RETURNING id, status, archived_at IS NOT NULL AS has_archive_date;

INSERT INTO activity_logs (user_id, action, entity_type, entity_id, entity_name)
SELECT 1, 'archived', 'campaign', id, name FROM campaigns WHERE id = 433
RETURNING action, entity_name;

ROLLBACK;

SELECT id, status FROM campaigns WHERE id = 433;
