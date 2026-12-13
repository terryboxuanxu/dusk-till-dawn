# Dusk Till Dawn

Compare sunlight along a route and choose a window seat. The site is a static browser app hosted on GitHub Pages.

- **Find flights** shows dated carrier and aircraft history. Open Google Flights or the airline to verify schedules, prices and availability.
- **Explore a flight** compares simulated local departure times. Select a time, inspect the aircraft or click it to enlarge its flight deck and open the manufacturer's drawing.
- **Seat map** offers typical layouts with estimated alignment and a three-seat comparison. In Cabin, drag to look around. Use Front and Back or focus the canvas and press W/S to move within the selected cabin. Click a window to open its view.
- **Explore Earth** shows the selected route with lighting at departure. Drag to rotate. 3D loads on demand.

Old `flight/` and `network/` links redirect to `earth/` and keep their `?flight=` route.

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/.

## Data and scope

The project began with the 2026 #30DayMapChallenge. The current planner uses an expanded scheduled-service airport directory, BTS historical data, and a separate simulation model. See [credits, licenses and data regeneration](CREDITS.md). No availability API or affiliate links are included. Departures and arrivals in Explore are illustrative. Real routings, seats and aircraft vary.

## Verification

With Node, Playwright, pngjs and Chrome available, run `node tests/planner.cjs`, `node tests/recovery.cjs`, `node tests/walk.cjs` and `node tests/matrix.cjs`. Screenshots go to `test-results/` or the directory set in SCREEN_DIR. Neither script requires a deployment.

Created by Terry Boxuan Xu.

## Sharing and recovery

A link such as [JFK to London](https://terryboxuanxu.github.io/dusk-till-dawn/earth/index.html?flight=JFK-LHR&seat=0.AA.B789-Y-32A#earth) encodes the leg, carrier, aircraft, cabin and seat. Cabin layouts are illustrative. An out-of-range row is moved to a valid row and the URL is updated. Preferences survive only where browser storage is available.

[Imagery processing notes](earth/README.md). Use debug=1 only to inspect the building counter.
