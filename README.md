# Dusk Till Dawn

An interactive atlas for long-haul travellers: sunlight and city lights across the planet, airports worldwide, single flights, and one-stop route comparisons.

Live pages (relative paths, served as a static site):

- `earth/` — Earth: same-instant day and night across regions, with the global airport layer
- `flight/` — Flight in Light: follow one flight and unfold it across projections
- `network/` — Air Network: compare one-stop options between two airports

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/.

## Origins

The project grew out of the 2026 #30DayMapChallenge. Each feature notes the challenge theme it came from:

| Day | Theme | Where it lives |
|---|---|---|
| 01 | Points | Airports layer on Earth (`earth/airports.js`, `data/airports.json`) |
| 17 | Light & dark | Earth: one rotating globe with world clocks |
| 22 | Projections | Flight |
| 24 | Network | Network |

Early static maps (Days 1–7) remain in the original challenge repository.

## Data

- Airports: [OurAirports](https://ourairports.com/data/), public domain. Airports with scheduled service and an IATA code. Points only; they do not imply routes.
- Imagery: NASA Blue Marble (2004) and Black Marble (2016). See `earth/README.md`.
- Direct routes: a November 2026 public route snapshot (`flight/nonstop.js`).

Created by Terry Boxuan Xu.
