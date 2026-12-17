-- One row per airport: local O&D trips (DB1B) against all passengers on its nonstop
-- segments (T-100), both over the demand window. A passenger who connects is counted
-- twice by T-100 (arriving and leaving) and not at all as local O&D, so
--   connecting passengers ~= (segment passengers - local O&D trips) / 2.
CREATE OR REPLACE TABLE airport_stats AS
WITH od AS (
  SELECT airport, sum(pdew) * 2 * 365 AS od_trips, count(*) FILTER (WHERE pdew >= 1) AS markets
  FROM opportunities GROUP BY airport
),
seg AS (
  SELECT airport, sum(pax) AS segment_pax,
         count(*) FILTER (WHERE deps >= 104) AS nonstops   -- 104+ flights a year, about weekly each way
  FROM (
    SELECT airport, other, sum(pax) AS pax, sum(deps) AS deps
    FROM (
      SELECT origin AS airport, dest AS other, pax, deps, month FROM segments
      UNION ALL
      SELECT dest, origin, pax, deps, month FROM segments
    )
    WHERE month >= getvariable('study_start') AND month < getvariable('study_start') + INTERVAL 12 MONTH
    GROUP BY airport, other
  )
  GROUP BY airport
)
SELECT od.airport, od.od_trips, od.markets, seg.segment_pax, seg.nonstops,
       greatest(seg.segment_pax - od.od_trips, 0) / 2 AS connecting_est
FROM od LEFT JOIN seg USING (airport);
