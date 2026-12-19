# Dusk Till Dawn

**Where should an airport fly next?** A route opportunity study for 283 US airports, built from one year of BTS ticket (DB1B Market) and flight (T-100 Domestic Segment) data, with Philadelphia (PHL) as the case study. The analysis page (`analysis.html`) shows three findings for any airport: demand with no nonstop, nonstops that local travellers alone could fill, and markets where one airline sets the price. A short game asks you to make the planner's call, and a backtest checks the rule of thumb against routes airlines actually started. [Methods](methods.html) lists data, assumptions, checks and limits.

The home page (`index.html`) is a desktop presentation on one globe, for any of the 283 US airports (PHL by default; `?origin=SMF` links another, and the city in the title or the airport button opens a picker). Eleven slides explain the problem: the question, demand from tickets, nonstops from flights flown, the largest market with no nonstop, the ten largest, the rule of thumb worked through on a seat map and a week of flights, a fare premium, the backtest, the limits and a hand-off to the globe and the analysis. One wheel or trackpad gesture, an arrow key or a swipe moves one slide; `F` presents full screen and `/` opens the airport picker. `story/story.js` builds each slide's copy, camera and charts from the analysis JSON and animates them with GSAP (core and Observer, in `vendor/`, see `vendor/README.md`). `story/globe.js` draws the Earth with the planner globe's shader (`earth/sphere.js`). With reduced motion on, each slide shows its finished view. Old `?airport=` links open the analysis, and old trip links open the globe.

The analysis is SQL run with DuckDB: `analysis/sql/01_*.sql` to `07_*.sql`. Rebuild the data with `python analysis/build.py --db1b <four DB1B Market zips> --t100 <T-100 zips>` (see Methods for the downloads).

The earlier globe and window-seat planner (`earth/`) is no longer in the navigation; old trip and share links still open it:

- **Route gaps** ("Where should PHL fly next?" under the search button) draws the study on the globe: thin lines are today's nonstops from the chosen airport, glowing dashes are the ten largest markets with travellers but no nonstop. Hover for the numbers, tap a dash to search that route. Searched routes inside the study show a one-line route insight above the results. `earth/insight.js` reads the same JSON as the analysis page.
- **Find flights** compares modelled direct, one-stop and two-stop paths. Trips start at a US airport; destinations are open, and the return leg still works. Search by hub, edit layovers, sort by time or cost and expand a path for local times. Your quotes in USD stay in this tab. Historical costs are US market averages. Separate leg averages are added for an illustrative comparison only.
- **Compare departure times** simulates the trip on the selected day. Each leg has its own aircraft, daylight and seat preview. Click the aircraft to inspect its flight deck and open the manufacturer's drawing.
- **Seat map** offers typical layouts with estimated alignment and a three-seat comparison. Galleys, lavatories, bars, closets and stairs follow a typical cabin layout for each type in `earth/lopa.js` and `earth/interiors.js`. Public reference links are in Layout notes. Seat rows, the seat map and window alignment all read that one layout. They are typical positions, not any one airline's monuments. Window view shows the sky and ground from the chosen seat. My seat returns to the original selection. Clicking another window selects its adjacent row.
- **Home globe** supports drag, zoom and double-click to recenter. Clear either airport to hide all route marks. The globe uses illustrative lighting. Flight comparisons use the travel date and local time.

Old `flight/` and `network/` links and home page share links redirect to `earth/` and keep their `?flight=` route. Home page links with `?airport=` open the analysis.

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/ for the presentation or http://localhost:8000/analysis.html for the analysis.

## Data and scope

The project began with the 2026 #30DayMapChallenge. The current planner uses an expanded scheduled-service airport directory, BTS historical data, and a separate simulation model. See [credits, licenses and data regeneration](CREDITS.md). The public build sends no live fare queries. See [connection coverage](docs/connections.md). Planned departures and arrivals are illustrative. Real routings, seats and aircraft vary.

## Verification

Run `node tests/network.mjs` with Node 22.12+ for airport coverage and transfer times. With Node, Playwright, pngjs and Chrome available, run `node tests/story.cjs` for the home page presentation, `node tests/analysis.cjs` for the analysis pages and `node tests/gaps.cjs` for route gaps on the globe, then `node tests/routes.cjs`, `node tests/planner.cjs`, `node tests/recovery.cjs` and `node tests/poster.cjs` for the globe and seat planner. Screenshots go to `test-results/` or the directory set in SCREEN_DIR. These checks run against a local server.

Created by Terry Boxuan Xu.

## Sharing and recovery

A link such as [JFK to London](https://terryboxuanxu.github.io/dusk-till-dawn/earth/index.html?flight=JFK-LHR&seat=0.AA.B789-Y-32A#earth) encodes the leg, carrier, aircraft, cabin and seat. Cabin layouts are illustrative. An out-of-range row is moved to a valid row and the URL is updated. Preferences survive only where browser storage is available.

[Imagery processing notes](earth/README.md). Use debug=1 only to inspect the building counter.
