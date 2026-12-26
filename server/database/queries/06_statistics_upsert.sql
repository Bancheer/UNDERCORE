-- An import never creates a second row for a day and never overwrites manual numbers.
-- ROLLBACK at the end cancels everything, so the example can be repeated.
BEGIN;

-- Yesterday's row of one connected campaign before the import
CREATE TEMPORARY TABLE example ON COMMIT DROP AS
SELECT campaign_id, date
FROM campaign_statistics
WHERE data_source = 'mock' AND date = CURRENT_DATE - 1
ORDER BY campaign_id
LIMIT 1;

-- 1. The import brings new numbers: the row exists, so it is updated
INSERT INTO campaign_statistics AS current
  (campaign_id, date, impressions, clicks, conversions, spend, revenue, data_source)
SELECT campaign_id, date, 10000, 200, 5, 100, 150, 'mock' FROM example
ON CONFLICT (campaign_id, date) DO UPDATE
SET impressions = EXCLUDED.impressions,
    clicks      = EXCLUDED.clicks,
    conversions = EXCLUDED.conversions,
    spend       = EXCLUDED.spend,
    revenue     = EXCLUDED.revenue,
    data_source = EXCLUDED.data_source,
    updated_at  = now()
WHERE current.data_source <> 'manual'
RETURNING 'import updated the row' AS step, spend, data_source;

-- 2. A person corrects the same day
UPDATE campaign_statistics
SET spend = 120, data_source = 'manual', updated_at = now()
WHERE (campaign_id, date) IN (SELECT campaign_id, date FROM example)
RETURNING 'a person corrected it' AS step, spend, data_source;

-- 3. The same import again: WHERE protects the manual row, nothing is returned
INSERT INTO campaign_statistics AS current (campaign_id, date, spend, data_source)
SELECT campaign_id, date, 100, 'mock' FROM example
ON CONFLICT (campaign_id, date) DO UPDATE
SET spend = EXCLUDED.spend, data_source = EXCLUDED.data_source, updated_at = now()
WHERE current.data_source <> 'manual'
RETURNING 'this row must not appear' AS step, spend, data_source;

SELECT 'after the second import' AS step, spend, data_source
FROM campaign_statistics
WHERE (campaign_id, date) IN (SELECT campaign_id, date FROM example);

ROLLBACK;
