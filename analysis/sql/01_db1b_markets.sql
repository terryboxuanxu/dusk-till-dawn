-- One quarter of the DB1B Market file -> directional airport-to-airport markets.
-- DB1B is a 10% sample of tickets on US carriers. A "market" is one directional
-- trip component, e.g. PHL -> SMF, whether flown nonstop or with connections.
-- {csv} is replaced by build.py with the path of the unzipped quarterly CSV.
INSERT INTO db1b_market
SELECT
  Year                                   AS year,
  Quarter                                AS quarter,
  Origin                                 AS origin,
  Dest                                   AS dest,
  any_value(OriginState)                 AS origin_state,
  any_value(DestState)                   AS dest_state,
  MktCoupons                             AS coupons,      -- 1 = nonstop, 2+ = connecting
  TkCarrier                              AS tk_carrier,   -- ticketing carrier
  sum(Passengers)                        AS pax_sample,
  -- fares: drop bulk (tour package) fares and implausible values, as BTS does for its fare reports
  sum(CASE WHEN BulkFare = 0 AND MktFare BETWEEN 25 AND 3000 THEN MktFare * Passengers END) AS fare_x_pax,
  sum(CASE WHEN BulkFare = 0 AND MktFare BETWEEN 25 AND 3000 THEN Passengers END)           AS fare_pax,
  avg(NonStopMiles)                      AS miles
FROM read_csv('{csv}', header = true, ignore_errors = true)
WHERE OriginCountry = 'US' AND DestCountry = 'US'
GROUP BY ALL;
