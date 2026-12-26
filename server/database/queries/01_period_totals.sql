-- Totals of the last 30 full days, like the KPI cards on the Overview page.
-- Ratios are calculated from sums. NULLIF(x, 0) turns division by zero into NULL.
SELECT
  SUM(spend)                                                          AS spend,
  SUM(revenue)                                                        AS revenue,
  SUM(revenue) - SUM(spend)                                           AS profit,
  ROUND((SUM(revenue) - SUM(spend)) / NULLIF(SUM(spend), 0) * 100, 2) AS roi,
  SUM(clicks)::bigint                                                 AS clicks,
  SUM(conversions)::bigint                                            AS conversions,
  ROUND(SUM(conversions) / NULLIF(SUM(clicks), 0) * 100, 2)           AS conversion_rate,
  ROUND(SUM(spend) / NULLIF(SUM(conversions), 0), 2)                  AS cpa,
  ROUND(SUM(spend) / NULLIF(SUM(clicks), 0), 2)                       AS cpc
FROM campaign_statistics
WHERE date BETWEEN CURRENT_DATE - 30 AND CURRENT_DATE - 1;
