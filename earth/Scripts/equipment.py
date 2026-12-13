"""BTS TranStats. Usage: python equipment.py FJE.zip GEE.zip
Choose All months of one year and the columns listed in CREDITS.md.
Only represent exact model matches. Keep unsupported equipment in denominators.
"""
import collections,csv,io,json,sys,zipfile
from pathlib import Path
types=dict(zip('335 339 359 614 687 721 722 824 837 838 882 887 889'.split(),
               'A35K A339 A359 B738 A330 A21N A20N A339 B78X B38M A388 B788 B789'.split()))
base=Path(__file__).resolve().parents[2]/'data'/'aircraft-by-route'
base.mkdir(exist_ok=True,parents=True)
sets={}
for archive in sys.argv[1:]:
    z=zipfile.ZipFile(archive)
    rows=collections.defaultdict(collections.Counter)
    for r in csv.DictReader(io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.lower().endswith('.csv'))),encoding='utf-8-sig')):
        n=int(float(r['DEPARTURES_PERFORMED']))
        if not n or r['CLASS']!='F' or r['AIRCRAFT_CONFIG']!='1':continue
        key='-'.join(r[k] for k in ('ORIGIN','DEST','CARRIER'))
        month=r['YEAR']+'-'+r['MONTH'].zfill(2)
        rows[month][key,types.get(r['AIRCRAFT_TYPE'],'other')]+=n
    months=sorted(rows)[-6:]
    print(archive,months,flush=True)
    for m in months:
        for (key,t),n in rows[m].items():
            item=sets.setdefault(key,[months,collections.Counter()])
            item[1][t]+=n
result=collections.defaultdict(dict)
for k,(months,c) in sets.items():
    if not k[0].isalpha():continue
    found=[[x,n] for x,n in c.most_common() if x!='other'][:2]
    result[k[0]][k]=[months[0],months[-1],sum(c.values()),found]
for word,data in result.items():
    (base/(word+'.json')).write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
print(len(sets),{k:result[k[0]].get(k) for k in ['JFK-LHR-AA','LHR-JFK-BA','JFK-LAX-B6','LAX-JFK-DL','LAX-HND-NH']})
