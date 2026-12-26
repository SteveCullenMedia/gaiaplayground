"""Rebuild the local system supplement from two NASA PSCompPars CSV exports.
Then run scripts/pack-vmag.py, which adds sy_vmag.
Pass planet.csv then refs.csv, in the column orders below, via the command line.
https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+...+from+pscomppars&format=csv
"""
from pathlib import Path
import csv,json,math,sys
dist=Path(__file__).resolve().parent.parent/'dist'
columns='pl_name hostname pl_orbper pl_orbsmax pl_rade pl_bmasse pl_bmassprov pl_orbeccen pl_orbincl pl_eqt pl_insol st_rad st_mass st_teff disc_year discoverymethod pl_radelim pl_bmasselim pl_orbsmaxlim pl_orbperlim pl_orbeccenlim'
refs='pl_name pl_rade_reflink pl_orbsmax_reflink pl_eqtlim pl_insollim st_radlim st_masslim'
def table(path,fields):
 with open(path,encoding='utf-8') as f:
  r=csv.DictReader(f)
  assert set(fields.split())<=set(r.fieldnames)
  return {x['pl_name']:x for x in r}
data,meta=table(sys.argv[1],columns),table(sys.argv[2],refs)
out={}
for host in json.loads((dist/'hosts7.json').read_text()):
 for name in host['planets']:
  r=data[name] | meta[name]
  assert r['hostname']==host['name']
  def v(k):
   val=r.get(k)
   if not val or float(r.get(k+'lim') or 0)!=0:return None
   assert math.isfinite(float(val))
   return float(val)
  # Short keys keep the payload small. Omit limits instead of treating them as measurements.
  p=dict(a=v('pl_orbsmax'),period=v('pl_orbper'),r=v('pl_rade'),mass=v('pl_bmasse'),via=r['pl_bmassprov'],
    e=v('pl_orbeccen'),i=v('pl_orbincl'),temp=v('pl_eqt'),flux=v('pl_insol'),rs=v('st_rad'),ms=v('st_mass'),
    ts=v('st_teff'),discovery=int(r['disc_year']),method=r['discoverymethod'],
    estimated='CALCULATED_VALUE' in r['pl_rade_reflink'],derived='CALCULATED_VALUE' in r['pl_orbsmax_reflink'])
  out[name]={k:v for k,v in p.items() if v is not None and v is not False and v!=''}
assert len(out)==4520
(dist/'planets.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
