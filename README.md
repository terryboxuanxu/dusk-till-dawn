# Dusk Till Dawn

An interactive atlas for long-haul travellers: sunlight and city lights across the planet, the world's busiest airports, and flights with one-stop comparisons.

Everything happens on one page, `earth/`:

- Day and night on a rotating globe, with world clocks
- The 50 busiest airports as points
- A trip: pick two airports, compare nonstop and one-stop options, and watch the flight on the same clock

Old `flight/` and `network/` links redirect to `earth/` and keep their `?flight=` route.

Run locally from this folder:

```sh
python -m http.server 8000
```

then open http://localhost:8000/.

## Origins

The project grew out of the 2026 #30DayMapChallenge. Each feature notes the challenge theme it came from:

| Day | Theme | Where it lives |
|---|---|---|
| 01 | Points | Airports layer on Earth: the 50 busiest airports (`earth/airports.js`, reading `flight/airport-catalog.js`) |
| 17 | Light & dark | Earth: one rotating globe with world clocks |
| 02 | Lines | Great-circle flight paths on the globe |
| 24 | Network | One-stop options inside the trip panel |
| 28 | Senses: Feeling | Body clock vs destination clock in the trip panel, with your usual sleep hours |

Early static maps (Days 1–7) remain in the original challenge repository.

## Data

- Airports: the 50 busiest airports by total 2025 passengers (`flight/airport-catalog.js`).
- Imagery: NASA Blue Marble (2004) and Black Marble (2016). See `earth/README.md`.
- Direct routes: a November 2026 public route snapshot (`flight/nonstop.js`).

Created by Terry Boxuan Xu.
