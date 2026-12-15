# Dusk Till Dawn

Compare sunlight along a route and choose a window seat. The site is a static browser app hosted on GitHub Pages.

- **Find flights** compares modelled direct, one-stop and two-stop paths. Search by hub, edit layovers, sort by time or cost and expand a path for local times. Your quotes in USD stay in this tab. Historical costs are US market averages. Separate leg averages are added for an illustrative comparison only.
- **Compare departure times** simulates the trip on the selected day. Each leg has its own aircraft, daylight and seat preview. Click the aircraft to inspect its flight deck and open the manufacturer's drawing.
- **Seat map** offers typical layouts with estimated alignment and a three-seat comparison. In Cabin, drag to look around. Hold Front or Back, use W/S, or tap the visible aisle floor to walk between classes. On wide bodies look for the left and right aisle controls or use A/D at open crossings. On the A380, use Upper deck and Main deck to change floors. Walk to the front to reach the flight deck door (or the stairs on the A380 upper deck), or to the back for the aft galley. Galleys, lavatories, bars, closets and stairs follow a typical cabin layout for each type in `earth/lopa.js` and `earth/interiors.js`. Public reference links are in Layout notes. Seat rows, the seat map, window alignment and the 3D cabin all read that one layout. They are typical positions, not any one airline's monuments. My seat returns to the original selection. Clicking another window selects its adjacent row.
- **Home globe** supports drag, zoom and double-click to recenter. Clear either airport to hide all route marks. The globe uses illustrative lighting. Flight comparisons use the travel date and local time.

Old `flight/` and `network/` links redirect to `earth/` and keep their `?flight=` route.

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/.

## Data and scope

The project began with the 2026 #30DayMapChallenge. The current planner uses an expanded scheduled-service airport directory, BTS historical data, and a separate simulation model. See [credits, licenses and data regeneration](CREDITS.md). The public build sends no live fare queries. See [connection coverage and the optional price service](docs/connections.md). Planned departures and arrivals are illustrative. Real routings, seats and aircraft vary.

## Verification

Run `node tests/network.mjs` and `node tests/fares.mjs` with Node 22.12+ for airport coverage, transfer times and mocked offers. With Node, Playwright, pngjs and Chrome available, run `node tests/routes.cjs`, `node tests/planner.cjs`, `node tests/recovery.cjs`, `node tests/walk.cjs` `node tests/matrix.cjs`, `node tests/poster.cjs` and `node tests/connected.cjs`. Screenshots go to `test-results/` or the directory set in SCREEN_DIR. These checks run against a local server.

Created by Terry Boxuan Xu.

## Sharing and recovery

A link such as [JFK to London](https://terryboxuanxu.github.io/dusk-till-dawn/earth/index.html?flight=JFK-LHR&seat=0.AA.B789-Y-32A#earth) encodes the leg, carrier, aircraft, cabin and seat. Cabin layouts are illustrative. An out-of-range row is moved to a valid row and the URL is updated. Preferences survive only where browser storage is available.

[Imagery processing notes](earth/README.md). Use debug=1 only to inspect the building counter.
