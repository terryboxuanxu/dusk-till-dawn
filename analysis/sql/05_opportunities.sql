-- Every market seen from one airport, with a service status and a rule-of-thumb verdict.
-- Assumptions (shown on the Methods page):
--   * local O&D passengers alone must fill 80% of seats (connecting flow ignored, so this is conservative at hubs)
--   * regional jet = 76 seats, up to 1,200 miles; mainline narrowbody = 160 seats; over 2,500 miles = 190 seats
--   * under 200 miles is treated as a drive or rail market
CREATE OR REPLACE TABLE opportunities AS
WITH sides AS (
  SELECT a AS airport, b AS other, * EXCLUDE (a, b) FROM pairs
  UNION ALL
  SELECT b AS airport, a AS other, * EXCLUDE (a, b) FROM pairs
),
scored AS (
  SELECT *,
    CASE WHEN weekly_study < 1 THEN 'none' WHEN weekly_study < 7 THEN 'limited' ELSE 'daily' END AS status_study,
    CASE WHEN weekly_now   < 1 THEN 'none' WHEN weekly_now   < 7 THEN 'limited' ELSE 'daily' END AS status_now,
    CASE WHEN miles > 2500 THEN 190 ELSE 160 END                    AS mainline_seats,
    pdew * 7 / (CASE WHEN miles > 2500 THEN 190 ELSE 160 END * 0.8) AS mainline_weekly,  -- round trips a week local demand could fill
    pdew * 7 / (76 * 0.8)                                           AS rj_weekly,
    pdew / nullif(seats_study, 0)                                   AS local_fill             -- share of nonstop seats local demand alone could fill
  FROM sides
)
SELECT *,
  CASE
    WHEN miles < 200                          THEN 'drive'
    WHEN mainline_weekly >= 7                 THEN 'daily mainline'
    WHEN miles <= 1200 AND rj_weekly >= 7     THEN 'daily regional jet'
    WHEN mainline_weekly >= 3                 THEN 'several a week'
    WHEN mainline_weekly >= 1                 THEN 'weekly or seasonal'
    ELSE 'not yet'
  END AS verdict
FROM scored;
