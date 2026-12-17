-- Turn directional records into airport pairs (a < b) and line up demand with supply.
-- Demand window: the four DB1B quarters loaded (Jul 2024 - Jun 2025 in the published build).
-- Supply windows: the same 12 months ("study") and the latest 12 months of T-100 ("now").
SET VARIABLE study_start = (SELECT make_date(min(year * 100 + quarter) // 100, (min(year * 100 + quarter) % 100 - 1) * 3 + 1, 1) FROM db1b_market);
SET VARIABLE now_end     = (SELECT max(month) FROM segments);
SET VARIABLE now_start   = getvariable('now_end') - INTERVAL 11 MONTH;

CREATE OR REPLACE TABLE pairs AS
WITH demand AS (
  SELECT least(origin, dest) AS a, greatest(origin, dest) AS b,
         -- x10 for the 10% sample, /365 days, /2 directions = passengers per day each way (PDEW)
         sum(pax_sample) * 10 / 365.0 / 2                                   AS pdew,
         sum(CASE WHEN coupons = 1 THEN pax_sample ELSE 0 END) / sum(pax_sample) AS nonstop_share,
         sum(fare_x_pax) / nullif(sum(fare_pax), 0)                         AS fare,
         avg(miles)                                                         AS miles
  FROM db1b_market GROUP BY ALL
),
lead_carrier AS (
  -- the ticketing carrier that sold the most tickets in the market, and its share
  SELECT a, b, arg_max(tk_carrier, pax) AS top_carrier, max(pax) / sum(pax) AS top_share
  FROM (SELECT least(origin, dest) AS a, greatest(origin, dest) AS b, tk_carrier, sum(pax_sample) AS pax
        FROM db1b_market GROUP BY ALL)
  GROUP BY a, b
),
supply AS (
  SELECT least(origin, dest) AS a, greatest(origin, dest) AS b,
    sum(CASE WHEN month >= getvariable('study_start') AND month < getvariable('study_start') + INTERVAL 12 MONTH THEN seats END) / 365.0 / 2 AS seats_study,
    sum(CASE WHEN month >= getvariable('study_start') AND month < getvariable('study_start') + INTERVAL 12 MONTH THEN deps  END) / 52.0 / 2  AS weekly_study,
    sum(CASE WHEN month >= getvariable('now_start') THEN seats END) / 365.0 / 2 AS seats_now,
    sum(CASE WHEN month >= getvariable('now_start') THEN deps  END) / 52.0 / 2  AS weekly_now
  FROM segments GROUP BY ALL
)
SELECT d.a, d.b, d.pdew, d.nonstop_share, d.fare, d.miles, c.top_carrier, c.top_share,
       coalesce(s.seats_study, 0)  AS seats_study,  -- seats per day each way
       coalesce(s.weekly_study, 0) AS weekly_study, -- departures per week each way
       coalesce(s.seats_now, 0)    AS seats_now,
       coalesce(s.weekly_now, 0)   AS weekly_now
FROM demand d
LEFT JOIN lead_carrier c USING (a, b)
LEFT JOIN supply s USING (a, b);
