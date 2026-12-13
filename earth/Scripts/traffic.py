"""Regenerate from OurAirports airports.csv, mborsetti/airportsdata airports.csv
and BTS PREZIP On_Time_Reporting_Carrier_On_Time_Performance_1987_present_YYYY_M.zip.
python traffic.py our.csv zones.csv month1.zip month2.zip — see CREDITS.md.
"""
import csv, sys, io, json, zipfile, collections
from pathlib import Path
base = Path(__file__).resolve().parents[1]
def load(path):
    with open(path,encoding='utf-8-sig') as f:
        yield from csv.DictReader(f)
def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
zones={r['iata']:r for r in load(sys.argv[2]) if r['iata']}
airports={}
for r in load(sys.argv[1]):
    code=r['iata_code']
    if r['scheduled_service']!='yes' or code not in zones or len(code)!=3:continue
    z=zones[code]
    if '/' not in z['tz'] or not (r['municipality'] or z['city']):continue
    if abs(float(z['lat'])-float(r['latitude_deg']))>1 or abs(float(z['lon'])-float(r['longitude_deg']))>1:continue
    airports[code]=[r['municipality'] or z['city'],round(float(r['longitude_deg']),5),round(float(r['latitude_deg']),5),z['tz']]
print(len(airports))
save(base/'assets'/'commercial.json',airports)
counts=collections.defaultdict(lambda:[0,0,0,0])
months=set()
for f in sys.argv[3:]:
    z=zipfile.ZipFile(f)
    data=csv.reader(io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.lower().endswith('.csv'))),encoding='utf-8-sig'))
    h=next(data)
    year,mo,carrier,orig,dest,dep,late,cancel=[h.index(n) for n in ['Year','Month','Reporting_Airline','Origin','Dest','CRSDepTime','ArrDel15','Cancelled']]
    for r in data:
        if not r or not r[dep]:continue
        months.add('%s-%02d'%(r[year],int(r[mo])))
        hr=int(r[dep])//100%24
        key=r[orig]+'-'+r[dest]+'-'+r[carrier]+'-'+str(hr//6)
        c=counts[key];c[0]+=1;c[1]+=float(r[cancel] or 0)>0
        if r[late]:
            c[2]+=1;c[3]+=float(r[late])==0
# Group by departure airport for static, on-demand retrieval.
groups=collections.defaultdict(dict)
for k,v in counts.items():
    if v[2]>=20: groups[k[0]][k]=v
for prefix,records in groups.items():
    save(base.parent/'data'/'ontime'/(prefix+'.json'),dict(months=sorted(months),records=records))
print(months,len(counts),sum(map(len,groups.values())))
