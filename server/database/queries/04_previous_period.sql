-- The last 7 full days next to the 7 days before them, in one pass over the table.
-- FILTER limits the rows of one aggregate function only.
SELECT
  SUM(spend) FILTER (WHERE date >= CURRENT_DATE - 7)          AS spend,
  SUM(spend) FILTER (WHERE date < CURRENT_DATE - 7)           AS previous_spend,
  SUM(revenue - spend) FILTER (WHERE date >= CURRENT_DATE - 7) AS profit,
  SUM(revenue - spend) FILTER (WHERE date < CURRENT_DATE - 7)  AS previous_profit
FROM campaign_statistics
WHERE date BETWEEN CURRENT_DATE - 14 AND CURRENT_DATE - 1;
