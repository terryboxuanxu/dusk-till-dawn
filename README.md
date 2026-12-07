# Dusk Till Dawn

An interactive atlas for long-haul travellers: sunlight and city lights across the planet, the world's busiest airports, and flights with one-stop comparisons.

Everything happens on one page, `earth/`:

- Day and night on a rotating globe, with world clocks
- The 50 busiest airports as points
- A trip: pick two airports, compare nonstop and one-stop options, watch the flight on the same clock, see which window catches the sunrise, and print a trip card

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
| 01 | Points | The 50 busiest airports on the globe; hover for a name, tap for a card (`earth/airports.js`) |
| 02 | Lines | Great-circle flight paths, lit behind the aircraft |
| 05 | Senses: Sight | Seat page: the airlines that actually fly each leg (Wikipedia airport pages), their aircraft types that have the range, side views drawn to scale in each airline's livery, a 3D cabin you can look around, and window seats whose windows open onto the view outside (real sun and moon, Sentinel-2 10 m imagery near the aircraft, the city side on takeoff and landing) |
| 12 | Power | “What if this hub closed?” on each airport card, within this directory |
| 13 | Interactions | Airport → trip → options → timeline → clock, all on one screen |
| 17 | Light & dark | One rotating globe with world clocks |
| 18 | NULL | Every empty state explains why: no fare, not in directory, no sunrise, zero impact, load failure |
| 24 | Network | Nonstop and one-stop options in the trip panel |
| 25 | Is this a map? | Boarding-pass timeline: the trip in absolute time, coloured by the sky outside |
| 28 | Senses: Feeling | Body clock vs destination clock, with your usual sleep hours |
| 30 | Pen & paper | Printable trip card with a route sketch and space for notes |

Early static maps (Days 1–7) remain in the original challenge repository.

## Data

- Airports: the 50 busiest airports by total 2025 passengers (`flight/airport-catalog.js`).
- Imagery: NASA Blue Marble (2004) and Black Marble (2016). See `earth/README.md`.
- Direct routes: a November 2026 public route snapshot (`flight/nonstop.js`).

Created by Terry Boxuan Xu.
