# Dusk Till Dawn

Compare sunlight along a route and choose a window seat. The site is a static browser app hosted on GitHub Pages.

- **Find flights** shows dated carrier and aircraft history. Open Google Flights or the airline to verify schedules, prices and availability.
- **Explore a flight** compares simulated local departure times. Select a time, inspect the aircraft or click it to enlarge its flight deck and open the manufacturer's drawing.
- **Seat map** offers typical layouts with estimated alignment and a three-seat comparison. In Cabin, drag to look around. Hold Front or Back, use W/S, or tap the visible aisle floor to walk between classes. On wide bodies look for the left and right aisle controls or use A/D at open crossings. On the A380, use Upper deck and Main deck to change floors. Walk to the front to reach the flight deck door (or the stairs on the A380 upper deck), or to the back for the aft galley. Galleys, lavatories, bars, closets and stairs follow a typical cabin layout for each type in `earth/lopa.js`, drawn from airlines' published seat maps; seat rows, the seat map, window alignment and the 3D cabin all read that one layout. They are typical positions, not any one airline's monuments. My seat returns to the original selection. Clicking another window selects its adjacent row.
- **Home globe** supports drag, zoom and double-click to recenter. Clear either airport to hide all route marks. The globe uses illustrative lighting. Flight comparisons use the travel date and local time.

Old `flight/` and `network/` links redirect to `earth/` and keep their `?flight=` route.

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/.

## Data and scope

The project began with the 2026 #30DayMapChallenge. The current planner uses an expanded scheduled-service airport directory, BTS historical data, and a separate simulation model. See [credits, licenses and data regeneration](CREDITS.md). No availability API or affiliate links are included. Departures and arrivals in Explore are illustrative. Real routings, seats and aircraft vary.

## Verification

With Node, Playwright, pngjs and Chrome available, run `node tests/planner.cjs`, `node tests/recovery.cjs`, `node tests/walk.cjs` `node tests/matrix.cjs`, `node tests/poster.cjs` and `node tests/connected.cjs`. Screenshots go to `test-results/` or the directory set in SCREEN_DIR. These checks run against a local server.

Created by Terry Boxuan Xu.

## Sharing and recovery

A link such as [JFK to London](https://terryboxuanxu.github.io/dusk-till-dawn/earth/index.html?flight=JFK-LHR&seat=0.AA.B789-Y-32A#earth) encodes the leg, carrier, aircraft, cabin and seat. Cabin layouts are illustrative. An out-of-range row is moved to a valid row and the URL is updated. Preferences survive only where browser storage is available.

[Imagery processing notes](earth/README.md). Use debug=1 only to inspect the building counter.
