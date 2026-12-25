# Dusk Till Dawn

**Where should your airport fly next?** A route opportunity study for any of 283 US airports, built from public US DOT ticket and flight data and told as a 12-slide interactive presentation. Philadelphia (PHL) is the case study.

**[Open the presentation](https://terryboxuanxu.github.io/dusk-till-dawn/)** · [Analysis](https://terryboxuanxu.github.io/dusk-till-dawn/analysis.html) · [Methods](https://terryboxuanxu.github.io/dusk-till-dawn/methods.html) · [SQL](analysis/sql)

[![The presentation for Philadelphia: the answer first, three routes drawn on the globe](media/deck.gif)](https://terryboxuanxu.github.io/dusk-till-dawn/)

## The answer for Philadelphia

Seven markets from PHL have enough travelers for a nonstop several times a week or more, and no nonstop today. The three largest:

| Market | Travelers a day each way | Ticket spend a year | Top seller | Enough for |
|---|---:|---:|---|---|
| Sacramento (SMF), 2,458 mi | 98 | $23M | American, 39% | Several flights a week |
| Honolulu (HNL), 4,920 mi | 98 | $39M | American, 56% | Several flights a week |
| Santa Ana (SNA), 2,380 mi | 82 | $22M | American, 63% | Several flights a week |

Almost everyone in these markets connects today. American, which runs a hub at PHL, already sells the most tickets in all three. Pick any other US airport in the presentation, or link one with `?origin=SMF`, and every number rebuilds from the same data.

## How it works

1. **Demand.** BTS DB1B Market, a 10% sample of US airline tickets (July 2024 to June 2025), gives local trips between every pair of airports, however many connections they took. The unit is passengers a day each way (PDEW).
2. **Supply.** BTS T-100 Domestic Segment gives every nonstop flown, by month, in the same year and in the latest 12 months (October 2025 to September 2026).
3. **The gap.** Markets over 200 miles away with fewer than one nonstop a week.
4. **Rule of thumb.** PDEW × 7 ÷ (seats × 80% load factor) = flights a week, with 160 seats, 190 over 2,500 miles, or a 76-seat regional jet up to 1,200 miles. The verdict is daily, several a week (three or more), weekly or seasonal, or not yet.
5. **Ticket spend.** PDEW × 2 × 365 × the average fare: the size of a market in what travelers paid, not airline revenue.

The SQL runs in DuckDB: [`analysis/sql`](analysis/sql) files `01` to `07`, run in order by [`analysis/build.py`](analysis/build.py). Every definition and assumption is on the [Methods page](https://terryboxuanxu.github.io/dusk-till-dawn/methods.html).

## Does the rule work?

A backtest across every US market with no nonstop in the ticket year: of the markets the rule rated daily-sized, 17.5% had a nonstop in the latest 12 months, against 0.3% of those rated not yet. They were 59 times as likely to get one. Most still have none: demand is necessary, not sufficient. A second check compares DB1B with T-100 at PHL to estimate how much of its traffic is connecting.

## What it cannot tell you

- **Airport, not catchment.** People near Philadelphia who drive to EWR, BWI or ABE count at those airports.
- **A 10% sample.** Small markets are noisy, so the study only flags routes with real volume.
- **No stimulation or connecting flow.** A new nonstop usually grows its market, and hub flights carry connecting passengers. Both would raise the verdicts.
- **No airline economics.** Aircraft, crews, hub strategy and competitors decide whether a route opens.
- **Domestic only.**

## Reproduce

1. Download four quarters of DB1B Market from [BTS PREZIP](https://www.transtats.bts.gov/PREZIP/) and T-100 Domestic Segment for the matching years (the fields are listed on the Methods page).
2. Build the data and serve the site:

```sh
pip install duckdb
python analysis/build.py --db1b Origin_and_Destination_Survey_DB1BMarket_*.zip --t100 t100_*.zip
python -m http.server 8000
```

Then open http://localhost:8000/. With Node, Playwright and pngjs, `node tests/story.cjs` checks the presentation and `node tests/analysis.cjs` the analysis and methods pages. Screenshots go to `test-results/`.

## How it was made

Terry Boxuan Xu set the question, the scope and the case study, and reviewed every result. The code, including the SQL pipeline and this site, was written with Claude, an AI coding assistant. The presentation uses [GSAP](https://gsap.com) and a WebGL globe.

## Repository

- `index.html`, `story/`: the presentation
- `analysis.html`, `analysis/`: the analysis page, the SQL, the build script and the published data
- `methods.html`: definitions, checks and limits
- `earth/`: an earlier globe flight planner that started with the 2026 #30DayMapChallenge. It is no longer linked from the site, and old trip links (`?flight=`) still open it. Its checks are `tests/routes.cjs`, `planner.cjs`, `recovery.cjs`, `poster.cjs`, `gaps.cjs` and `network.mjs`.

Data: US DOT Bureau of Transportation Statistics (DB1B Market and T-100 Domestic Segment), US government public data. Earth imagery: NASA Blue Marble and Black Marble, with clouds from Solar System Scope (CC BY 4.0). Full sources and licenses are in [CREDITS.md](CREDITS.md).
