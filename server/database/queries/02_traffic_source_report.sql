-- One row per traffic source for the last 30 full days.
-- LEFT JOIN keeps sources without campaigns. The date condition stands in ON, not in
-- WHERE: in WHERE it would remove the rows where statistics are NULL.
SELECT
  ts.name                                                                   AS source,
  COUNT(DISTINCT c.id)                                                      AS campaigns,
  COALESCE(SUM(s.spend), 0)                                                 AS spend,
  COALESCE(SUM(s.revenue - s.spend), 0)                                     AS profit,
  ROUND((SUM(s.revenue) - SUM(s.spend)) / NULLIF(SUM(s.spend), 0) * 100, 2) AS roi
FROM traffic_sources ts
LEFT JOIN campaigns c ON c.traffic_source_id = ts.id
LEFT JOIN campaign_statistics s
  ON s.campaign_id = c.id
  AND s.date BETWEEN CURRENT_DATE - 30 AND CURRENT_DATE - 1
GROUP BY ts.id
ORDER BY spend DESC;
