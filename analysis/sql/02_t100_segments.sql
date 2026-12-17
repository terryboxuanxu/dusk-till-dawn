-- BTS T-100 Domestic Segment (all carriers): what actually flew, by month.
-- Keep scheduled passenger service only (CLASS F).
-- {t100} is replaced by build.py with a list of CSV paths.
CREATE OR REPLACE TABLE segments AS
SELECT
  make_date(YEAR::INT, MONTH::INT, 1)    AS month,
  ORIGIN                                 AS origin,
  DEST                                   AS dest,
  sum(DEPARTURES_PERFORMED)              AS deps,
  sum(SEATS)                             AS seats,
  sum(PASSENGERS)                        AS pax
FROM read_csv({t100}, header = true, union_by_name = true)
WHERE CLASS = 'F'
GROUP BY ALL;
