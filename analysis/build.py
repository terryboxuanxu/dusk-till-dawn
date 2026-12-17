"""Build the route-opportunity data behind the Analysis page.

Inputs (download from BTS TranStats, see analysis/README.md):
  --db1b  quarterly DB1B Market zips, e.g. Origin_and_Destination_Survey_DB1BMarket_2025_2.zip
  --t100  T-100 Domestic Segment (All Carriers) yearly zips or CSVs

Output: analysis/data/index.json and analysis/data/ap/<IATA>.json

    python analysis/build.py --db1b q1.zip q2.zip q3.zip q4.zip --t100 t100_2024.zip t100_2025.zip t100_2026.zip

All of the analysis is in the numbered files in analysis/sql/. This script only
unzips the inputs, runs those files in order with DuckDB and writes JSON.
"""
import argparse, json, os, pathlib, shutil, tempfile, zipfile

import duckdb

HERE = pathlib.Path(__file__).resolve().parent
SQL = HERE / 'sql'
OUT = HERE / 'data'
CATALOGUE = HERE.parent / 'earth' / 'assets' / 'commercial.json'
EXTRA = HERE.parent / 'earth' / 'assets' / 'extra-airports.json'
MIN_AIRPORT_PDEW = 100   # list airports with at least ~73,000 local trips a year
MIN_MARKET_PDEW = 1      # markets kept per airport file


def sql(name, **subs):
    text = (SQL / name).read_text()
    for k, v in subs.items():
        text = text.replace('{%s}' % k, v)
    return text


def extract(path, tmp):
    """Return CSV paths inside a zip (or the path itself if already a CSV)."""
    if not path.endswith('.zip'):
        return [path]
    # BTS gives every yearly T-100 download the same file name, so unzip each into its own folder
    dest = tempfile.mkdtemp(dir=tmp)
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if n.lower().endswith('.csv')]
        for n in names:
            z.extract(n, dest)
    return [os.path.join(dest, n) for n in names]


def r(x, nd=1):
    return None if x is None else round(x, nd)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db1b', nargs='+', required=True)
    ap.add_argument('--t100', nargs='+', required=True)
    ap.add_argument('--db', default=':memory:')
    a = ap.parse_args()

    con = duckdb.connect(a.db)
    con.execute(sql('00_schema.sql'))
    for z in a.db1b:
        tmp = tempfile.mkdtemp()
        try:
            for csv in extract(z, tmp):
                print('DB1B', os.path.basename(csv), flush=True)
                con.execute(sql('01_db1b_markets.sql', csv=csv.replace("'", "''")))
        finally:
            shutil.rmtree(tmp)  # each quarter is about 2 GB unzipped

    tmp = tempfile.mkdtemp()
    try:
        csvs = [c for z in a.t100 for c in extract(z, tmp)]
        con.execute(sql('02_t100_segments.sql', t100='[' + ','.join("'%s'" % c.replace("'", "''") for c in csvs) + ']'))
    finally:
        shutil.rmtree(tmp)

    for f in ['03_pairs.sql', '04_fare_curve.sql', '05_opportunities.sql', '06_airport_stats.sql', '07_backtest.sql']:
        print(f, flush=True)
        con.execute(sql(f))

    names = json.loads(CATALOGUE.read_text())
    if EXTRA.exists():
        names = {**json.loads(EXTRA.read_text()), **names}

    q = con.execute("SELECT min(year*10+quarter), max(year*10+quarter) FROM db1b_market").fetchone()
    study_start = con.execute("SELECT getvariable('study_start')").fetchone()[0]
    now_start, now_end = con.execute("SELECT getvariable('now_start'), getvariable('now_end')").fetchone()
    alpha, beta, r2, n = con.execute("SELECT alpha, beta, r2, n FROM fare_curve").fetchone()

    states = dict(con.execute("""
        SELECT origin, any_value(origin_state) FROM db1b_market GROUP BY origin""").fetchall())
    airports = con.execute(f"""
        SELECT s.airport, s.od_trips, s.markets, s.segment_pax, s.nonstops, s.connecting_est,
          count(*) FILTER (WHERE o.status_study = 'none' AND o.verdict IN ('daily mainline','daily regional jet')) AS gaps
        FROM airport_stats s JOIN opportunities o USING (airport)
        WHERE s.od_trips / 365.0 / 2 >= {MIN_AIRPORT_PDEW}
        GROUP BY ALL ORDER BY s.od_trips DESC""").fetchall()

    OUT.mkdir(exist_ok=True)
    shutil.rmtree(OUT / 'ap', ignore_errors=True)
    (OUT / 'ap').mkdir()
    cols = ['other', 'pdew', 'nonstop_share', 'fare', 'miles', 'fare_index', 'top_carrier', 'top_share',
            'seats_study', 'weekly_study', 'seats_now', 'weekly_now', 'status_study', 'status_now', 'verdict']
    for row in airports:
        code = row[0]
        rows = con.execute(f"""SELECT {', '.join(cols)} FROM opportunities
                               WHERE airport = ? AND pdew >= {MIN_MARKET_PDEW} ORDER BY pdew DESC""", [code]).fetchall()
        markets = []
        for m in rows:
            d = dict(zip(cols, m))
            markets.append([d['other'], r(d['pdew']), r(d['nonstop_share'], 2), r(d['fare'], 0), r(d['miles'], 0),
                            r(d['fare_index'], 2), d['top_carrier'], r(d['top_share'], 2), r(d['seats_study'], 0),
                            r(d['weekly_study']), r(d['seats_now'], 0), r(d['weekly_now']), d['status_study'],
                            d['status_now'], d['verdict']])
        (OUT / 'ap' / f'{code}.json').write_text(json.dumps({'airport': code, 'columns': cols, 'markets': markets},
                                                            separators=(',', ':')))

    others = {m for f in (OUT / 'ap').glob('*.json') for m in (x[0] for x in json.loads(f.read_text())['markets'])}
    backtest = [[v, m, l] for v, m, l, _ in con.execute("SELECT * FROM backtest").fetchall()]
    index = {
        'backtest': backtest,
        'demand': {'from': str(study_start)[:7], 'quarters': [q[0], q[1]]},
        'supply_now': {'from': str(now_start)[:7], 'to': str(now_end)[:7]},
        'fare_curve': {'alpha': r(alpha, 4), 'beta': r(beta, 4), 'r2': r(r2, 3), 'n': n},
        'assumptions': {'load_factor': 0.8, 'rj_seats': 76, 'rj_max_miles': 1200, 'mainline_seats': 160,
                        'longhaul_seats': 190, 'longhaul_miles': 2500, 'drive_miles': 200},
        'columns': ['code', 'od_trips', 'markets', 'segment_pax', 'nonstops', 'connecting_est', 'gaps'],
        'airports': [[a[0], round(a[1]), a[2], round(a[3] or 0), a[4] or 0, round(a[5] or 0), a[6]] for a in airports],
        'names': {c: [names[c][0] if c in names else c, states.get(c)] for c in sorted(others | {a[0] for a in airports})},
    }
    (OUT / 'index.json').write_text(json.dumps(index, separators=(',', ':'), ensure_ascii=False))
    print('airports', len(airports), 'curve', index['fare_curve'])


if __name__ == '__main__':
    main()
