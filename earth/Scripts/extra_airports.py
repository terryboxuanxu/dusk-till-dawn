"""Fill route endpoints missing in commercial.json. Inputs: WFW routes, OurAirports, airportsdata."""
from pathlib import Path
import json,csv,sys
def read(path):
    with open(path,encoding='utf-8-sig') as f:
        yield from csv.DictReader(f)
assets=Path(__file__).resolve().parents[1]/'assets'
catalog=json.loads((assets/'commercial.json').read_text(encoding='utf8'))
z={r['iata']:r for r in read(sys.argv[3]) if r['iata']}
a={r['iata_code']:r for r in read(sys.argv[2]) if r['iata_code']}
coords={}
for r in read(sys.argv[1]):
    for k in ('from','to'):
        coords[r[k+'_iata']]=[float(r[k+'_longitude']),float(r[k+'_latitude'])]
# Civil zones for specific missing airports in this snapshot, not a global country lookup.
zones={'PH':'Asia/Manila','CN':'Asia/Shanghai','BZ':'America/Belize','BR':'America/Sao_Paulo',
       'GB':'Europe/London','TZ':'Africa/Dar_es_Salaam','MA':'Africa/Casablanca','EG':'Africa/Cairo',
       'IN':'Asia/Kolkata','RS':'Europe/Belgrade','CO':'America/Bogota','BS':'America/Nassau',
       'AS':'Pacific/Pago_Pago','VI':'America/St_Thomas','ID':'Asia/Pontianak','ET':'Africa/Addis_Ababa',
       'US':'America/Juneau','CA':'America/Vancouver'}
custom={'DPT':'Asia/Vladivostok','SEK':'Asia/Srednekolymsk','KLL':'America/Anchorage',
        'MTM':'America/Metlakatla','ZGS':'America/Blanc-Sablon','PXN':'Asia/Kolkata'}
extra={}
for k in sorted(set(coords)-set(catalog)):
    lon,lat=coords[k]
    rec=a.get(k,{})
    zone=z.get(k,{})
    name=rec.get('municipality') or zone.get('city') or rec.get('name') or zone.get('name')
    if k=='PXN':name='Purnea'
    if '/' in zone.get('tz','') and abs(lat-float(zone['lat']))<.35 and abs(lon-float(zone['lon']))<.35:
        tz=zone['tz']
    else:tz=custom.get(k) or zones[rec['iso_country']]
    assert name and tz,k
    extra[k]=[name,round(lon,5),round(lat,5),tz]
print(len(extra),len(coords),len(catalog)+len(extra))
(assets/'extra-airports.json').write_text(json.dumps(extra,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8')
