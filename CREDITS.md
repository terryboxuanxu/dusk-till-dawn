# Dusk Till Dawn · Sources

## Route opportunity study (Analysis and Methods)

- US DOT Bureau of Transportation Statistics, [Airline Origin and Destination Survey (DB1B) Market](https://www.transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFI), 2024 Q3 to 2025 Q2, from [PREZIP](https://www.transtats.bts.gov/PREZIP/). A 10% sample of tickets on US carriers. US government public data.
- US DOT Bureau of Transportation Statistics, [T-100 Domestic Segment (All Carriers)](https://www.transtats.bts.gov/DL_SelectFields.aspx?gnoyr_VQ=GEE&QO_fu146_anzr=Nv4%20Pn44vr45), January 2024 to September 2026. US government public data.
- Built with [DuckDB](https://duckdb.org/) (MIT). Queries in `analysis/sql`, rebuild with `analysis/build.py`. Only aggregated airport-pair figures are published; no ticket records are republished.

## Home page presentation

- [GSAP](https://gsap.com) 3.15.1 core and Observer, under the [Standard "no charge" GSAP license](https://gsap.com/standard-license). Files in `vendor/gsap` are unchanged and keep their notices.
- The globe maps in `earth/assets/hd/`, and the lighter copies for phones and tablets in `earth/assets/hd/2k/`, are resampled from the Earth imagery credited below.
- `media/share.jpg` (the link preview) and `media/deck.gif` (the README animation) are captures of the presentation, with the same Earth imagery.

## Aircraft

Manufacturer planning publications consulted 2026-12-13. These are references for facts and measurements only. No manufacturer artwork, scans or vector paths are distributed. Profile surfaces and contours are independently constructed using principal dimensions, estimated stations, family-specific curvature and original layered shading. Artwork is illustrative. Secondary details including windows, engine options, gear, cabin layout and liveries are approximate. Marks and names belong to their respective owners.

| Model key | Manufacturer and general dimensions drawing | PDF page |
| --- | --- | --- |
|B738|[Boeing §2.2 · B738](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737NG_REV_C.pdf#page=35)|35|
|B38M|[Boeing §2.2 · B38M](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737MAX_RevK.pdf#page=26)|26|
|B788|[Boeing §2.2 · B787](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787_ACAP_Rev_Q.pdf#page=21)|21|
|B789|[Boeing §2.2 · B787](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787_ACAP_Rev_Q.pdf#page=22)|22|
|B78X|[Boeing §2.2 · B787](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787_ACAP_Rev_Q.pdf#page=23)|23|
|B77W|[Boeing §2.2 · B77W](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/777-200LR-300ER-F_Rev_G.pdf#page=18)|18|
|A20N|[Airbus §2-2-0 · A320](https://mediaassets.airbus.com/pm_38_916_916266-iujedqawwy.pdf?fileName=aca32001-jul-2026-2.pdf#page=48)|48|
|A21N|[Airbus §2-2-0 · A321](https://mediaassets.airbus.com/pm_38_916_916230-7u6neg4lfg.pdf?fileName=aca32101-jul-2026.pdf#page=71)|71|
|A330|[Airbus §2-2-0 · A330](https://mediaassets.airbus.com/pm_38_947_947445-4pkcw1ooov.pdf?fileName=ac-a330-dec-2026.pdf#page=61)|61|
|A339|[Airbus §2-2-0 · A330](https://mediaassets.airbus.com/pm_38_947_947445-4pkcw1ooov.pdf?fileName=ac-a330-dec-2026.pdf#page=66)|66|
|A359|[Airbus §2-2-0 · A350](https://mediaassets.airbus.com/pm_38_916_916746-gxtwm2qvq4.pdf?fileName=a350-aircraft-characteristics-airport-and-maintenance-planning.pdf#page=50)|50|
|A35K|[Airbus §2-2-0 · A350](https://mediaassets.airbus.com/pm_38_916_916746-gxtwm2qvq4.pdf?fileName=a350-aircraft-characteristics-airport-and-maintenance-planning.pdf#page=52)|52|
|A388|[Airbus §2-2-0 · A380](https://mediaassets.airbus.com/pm_38_947_947448-2ahmdopq8d.pdf?fileName=airbus-commercial-aircraft-ac-a380-dec-2026.pdf#page=34)|34|

A330 remains the legacy code for the -300 example. A339 is the -900. The 737-800 uses the winglet drawing. The A321neo uses the standard doors, not ACF. Reference sections distinguish horizontal overall length from body stations and attitude-dependent dimensions. All distances in frames.js are metres.

### Reproducible artwork

Run `node earth/Scripts/aircraft.mjs` to write the 13 neutral SVGs, main-deck window stations and illustrative carrier palettes in `earth/assets/aircraft` and `earth/assets/liveries`. The site and exporter use the same functions in `frames.js` and `profile.js`. Forward door and fuselage dimensions anchor the seven windscreen studies. The glass and panel finish are artistic interpretations. Secondary pane geometry and seat offsets are estimates. Carrier colours and titles come from the existing project artwork in `earth/liveries.js`. These studies do not verify fleet membership or route assignment.

## Cabin layouts · consulted 2026-12-14

Typical positions of galleys, lavatories, bars and stairs relative to the passenger doors (`earth/lopa.js`). Written descriptions on airlines' public seat-map pages, used as facts only; no seat-map images or drawings are copied.

- ANA seat maps: [787-8](https://ana.co.jp/en/be/travel-information/seat-map/b787-8), [787-9](https://www.ana.co.jp/en/au/travel-information/seat-map/b787-9), [787-10](https://www.ana.co.jp/en/gb/travel-information/seat-map/b787-10), [777-300ER](https://www.ana.co.jp/en/at/travel-information/seat-map/b777-300er/), [A380](https://www.ana.co.jp/en/us/travel-information/seat-map/a380/), [A320neo](https://www.ana.co.jp/en/gb/travel-information/seat-map/a320), [A321neo](https://www.ana.co.jp/en/us/guide/prepare/seatmap/domestic/a321_neo/), [737-800](https://www.ana.co.jp/en/us/guide/prepare/seatmap/domestic/738/)
- JAL aircraft and seats: [A350-900](https://jal.co.jp/en/aircraft/conf/359.html), [A350-1000](https://jal.co.jp/jp/en/aircraft/conf/351.html)
- [Cathay Pacific A330 seating plans](https://www.cathaypacific.com/cx/en_GB/flying-with-us/aircraft-and-fleet/airbus-a330.html)
- [seatmap.app Garuda Indonesia A330-300 seat ratings](https://seatmap.app/seat-map/garuda-indonesia-a330-300-251), for lavatory positions near doors 3 and 4
- Boeing airport planning documents, §2.4 typical interior arrangements: [787](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787_ACAP_Rev_Q.pdf), [777-200LR/-300ER](https://www.boeing.com/resources/boeingdotcom/commercial/airports/acaps/777-200LR-300ER-F_Rev_G.pdf)

Row ranges were fitted to these layouts (A330 and A330-900 economy 15–49, 787-9 economy 20–47, A350-900 business 1–8 and economy 15–47, A350-1000 business 1–11 and economy 20–57, 777-300ER economy 30–54, A380 upper deck business 6–21). Links to rows that no longer exist move to the nearest valid row.

## Airport and flight data · snapshot 2026-12-13

- [OurAirports](https://ourairports.com/data/) airports.csv, public domain. Only scheduled-service airports matched to IATA codes and time zones are included in the expanded search. City and position are from this catalogue, falling back to airportsdata for city. Original featured points are retained.
- [airportsdata by Mike Borsetti and contributors](https://github.com/mborsetti/airportsdata), airportsdata/airports.csv for time zones and cross-checks. MIT license below.
- US DOT Bureau of Transportation Statistics, TranStats [international segments](https://www.transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=Nv4+Pn44vr45&gnoyr_VQ=FJE) and [domestic segments](https://www.transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=Nv4+Pn44vr45&gnoyr_VQ=GEE). US government public data. Download all months for the same year with DEPARTURES_PERFORMED, PASSENGERS, UNIQUE_CARRIER, CARRIER, ORIGIN, DEST, AIRCRAFT_TYPE, AIRCRAFT_CONFIG, YEAR, MONTH and CLASS. Run python earth/Scripts/equipment.py FJE.zip GEE.zip. Scheduled passenger service (class F), passenger configuration, latest six reported months. Ranked by performed departures. The denominator includes unsupported and ambiguous [equipment codes](https://www.transtats.bts.gov/Download_Lookup.asp?Y11x72=Y_NVePeNSg_glcR) including combined 777-300 variants. Only supported matches are shown. Aircraft histories cannot establish a future assignment.
- [BTS on-time reporting carriers](https://www.transtats.bts.gov/PREZIP/), US government public data, On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_8.zip and _9.zip. Run python earth/Scripts/traffic.py ourairports.csv airportsdata.csv august.zip september.zip. Arrival delay under 15 min among records with ArrDel15, at least 20 known arrivals per operator, direction and local six-hour scheduled departure window. Cancellations reported separately. No individual flight or passenger records are republished.
- Legacy operator suggestions from Wikipedia airport articles, December 2026 (factual compilation; [Wikipedia terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use)). Treat as indicative, never as inventory. Legacy FlightsFrom directory is not used for search or as proof of bookable service.

## Earth

[Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) (November 2004) and [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) (2016), NASA Earth Observatory. US government imagery. Terrain from NASA-hosted GEBCO_08 elevation. Cloud and ocean textures adapted from [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), including a reprojected, colour-adjusted Atlantic social preview and the day, night and cloud layers in earth-lite.webp and earth-map.webp. Rebuild the two packed textures with Node and sharp using `node earth/Scripts/globe.cjs`. [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017), 2016 vintage, CC BY 4.0. Buildings © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Three.js (MIT), SunCalc (BSD-2-Clause).

## airportsdata license

The MIT License (MIT)

Copyright (c) 2020- Mike Borsetti <mike@borsetti.com>

This project includes data from https://github.com/mwgg/Airports Copyright
(c) 2014 mwgg

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Connecting routes and price history

The network is a filtered and compacted adaptation of [WhatFliesWhere flight routes](https://whatflieswhere.com/data/routes), 14 December 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The directional links describe possible routes. They have no operating dates, fares, transfer protection or availability.

The [US DOT Consumer Airfare Report, Table 1a](https://data.transportation.gov/d/tfrh-tu9e) provides airport-pair averages for 2026 Q1. These are historical one-way USD market averages across itineraries, rounded to dollars. They are not connecting ticket quotes or a price for a particular cabin. Source query fields airport_1, airport_2, fare and passengers, year 2026 and quarter 1.

The timetable sample uses [BTS Reporting Carrier On-Time Performance](https://www.transtats.bts.gov/ONTIME/) for Sep 15–16, 2026. We exclude cancellations and retain reporting airline, flight number, origin, destination, scheduled local departure and scheduled elapsed minutes. Rebuild with python earth/Scripts/network.py routes.csv fares.csv september.zip. These records describe past service only.
