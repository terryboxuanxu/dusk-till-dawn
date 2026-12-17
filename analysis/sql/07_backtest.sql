-- Backtest: of the markets with no nonstop during the demand window, how many had one
-- (at least weekly) in the latest 12 months of T-100? If the verdicts carry signal,
-- the share should fall from "daily" down to "not yet".
-- Each pair is counted once (airport < other); pairs under 200 miles are left out.
CREATE OR REPLACE TABLE backtest AS
SELECT
  CASE WHEN verdict IN ('daily mainline', 'daily regional jet') THEN 'daily'
       ELSE verdict END                              AS verdict_group,
  count(*)                                          AS markets,
  count(*) FILTER (WHERE status_now <> 'none')      AS launched,
  avg((status_now <> 'none')::INT)                  AS launch_rate
FROM opportunities
WHERE status_study = 'none' AND miles >= 200 AND airport < other
GROUP BY ALL
ORDER BY launch_rate DESC;
