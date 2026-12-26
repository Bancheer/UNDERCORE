-- The second page of active campaigns, 10 rows per page, most profitable first.
-- The subquery adds up statistics first, so every campaign stays one row.
-- COUNT(*) OVER () is the number of matching rows before LIMIT cuts the page out.
SELECT
  c.id,
  c.name,
  ts.name          AS source,
  u.full_name      AS buyer,
  totals.spend,
  totals.profit,
  COUNT(*) OVER () AS total_rows
FROM campaigns c
JOIN traffic_sources ts ON ts.id = c.traffic_source_id
JOIN users u ON u.id = c.assigned_user_id
LEFT JOIN (
  SELECT campaign_id, SUM(spend) AS spend, SUM(revenue - spend) AS profit
  FROM campaign_statistics
  WHERE date BETWEEN CURRENT_DATE - 30 AND CURRENT_DATE - 1
  GROUP BY campaign_id
) totals ON totals.campaign_id = c.id
WHERE c.status = 'active'
-- The id makes the order of equal rows stable, otherwise a row could appear on two pages
ORDER BY totals.profit DESC NULLS LAST, c.id
LIMIT 10 OFFSET 10;
