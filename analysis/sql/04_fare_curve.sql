-- National fare curve: ln(fare) = alpha + beta * ln(miles), fitted on pairs with at least
-- 10 passengers a day each way. A market's fare index is its fare divided by the curve,
-- so 1.25 means 25% above what a typical US market of that length pays.
CREATE OR REPLACE TABLE fare_curve AS
SELECT regr_intercept(ln(fare), ln(miles)) AS alpha,
       regr_slope(ln(fare), ln(miles))     AS beta,
       regr_r2(ln(fare), ln(miles))        AS r2,
       count(*)                            AS n
FROM pairs WHERE pdew >= 10 AND fare > 0 AND miles >= 50;

ALTER TABLE pairs ADD COLUMN IF NOT EXISTS fare_index DOUBLE;
UPDATE pairs SET fare_index = fare / exp((SELECT alpha FROM fare_curve) + (SELECT beta FROM fare_curve) * ln(miles))
WHERE fare > 0 AND miles >= 50;
