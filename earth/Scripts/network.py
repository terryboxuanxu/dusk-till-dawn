"""python network.py routes.csv fares.csv september.zip
WhatFliesWhere 2026-12-14, DOT Table 1a Q1 2026, BTS on-time September 2026.
No projections or fares derived from flight distance.
"""
import csv, json, zipfile, io, sys, collections
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'assets'
def records(path):
    with open(path,encoding='utf-8-sig') as f:
        yield from csv.DictReader(f)
def save(name,obj):
    data=json.dumps(obj,sort_keys=True,separators=(',',':'))
    (root/(name+'.json')).write_text(data+'\n',encoding='utf-8')
    print(name,len(obj),len(data))
routes=collections.defaultdict(set)
for r in records(sys.argv[1]):
    a,b=r['from_iata'],r['to_iata']
    if a!=b and len(a)==len(b)==3:routes[a].add(b)
print('directed',sum(map(len,routes.values())))
save('connections',{a:''.join(sorted(v)) for a,v in routes.items()})
prices={}
for r in records(sys.argv[2]):
    k=''.join(sorted([r['airport_1'],r['airport_2']]))
    if r['fare'] and float(r['fare'])>0:prices[k]=round(float(r['fare']))
save('airfare-us',prices)
# An actual single weekday plus the following day for overnight connections.
# Keep scheduled block minutes (includes taxi time) and local takeoff clock.
with zipfile.ZipFile(sys.argv[3]) as z:
    f=io.TextIOWrapper(z.open(next(p for p in z.namelist() if p.lower().endswith('.csv'))),encoding='utf8')
    by=collections.defaultdict(lambda:collections.defaultdict(list))
    for r in csv.DictReader(f):
        if r['FlightDate'] not in ['2026-09-15','2026-09-16'] or float(r['Cancelled']) or not r['CRSElapsedTime']:continue
        a,b=r['Origin'],r['Dest']
        by[a[0]][a+b].append([int(r['DayofMonth'])-15,r['CRSDepTime'],int(float(r['CRSElapsedTime'])),r['IATA_CODE_Reporting_Airline']+r['Flight_Number_Reporting_Airline']])
(root/'timetable').mkdir(exist_ok=True)
for letter,values in by.items():
    save('timetable/'+letter,{k:sorted(v) for k,v in values.items()})
save('past-pairs',sorted(k for values in by.values() for k in values))
