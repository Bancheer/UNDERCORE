-- Campaigns that lost money over the last 7 full days, biggest loss first.
-- WHERE filters daily rows before grouping, HAVING filters the finished groups.
SELECT
  c.id,
  c.name,
  SUM(s.spend)             AS spend,
  SUM(s.revenue - s.spend) AS profit
FROM campaigns c
JOIN campaign_statistics s ON s.campaign_id = c.id
WHERE s.date BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE - 1
GROUP BY c.id
HAVING SUM(s.revenue - s.spend) < 0
ORDER BY profit
LIMIT 10;
