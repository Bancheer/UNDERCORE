-- EXPLAIN ANALYZE runs a query and shows how PostgreSQL found the rows.
-- "Index Scan" or "Bitmap Index Scan" means that an index was used,
-- "Seq Scan" means that the whole table was read.
EXPLAIN (ANALYZE, COSTS OFF)
SELECT date, spend, revenue
FROM campaign_statistics
WHERE campaign_id = 433
ORDER BY date DESC
LIMIT 7;

-- No index can help here: every row of the table is needed
EXPLAIN (ANALYZE, COSTS OFF)
SELECT SUM(spend) FROM campaign_statistics;
