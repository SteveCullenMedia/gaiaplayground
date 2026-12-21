"""Build the Earth-view supplement from NASA Exoplanet Archive PSCompPars.
Pass a CSV from the TAP sync endpoint using the query below.
select pl_name,tran_flag,pl_imppar,pl_impparlim,pl_ratror,pl_ratrorlim,pl_ratdor,pl_ratdorlim,pl_orbincllim,pl_trandur,pl_trandurlim,pl_trandep,pl_trandeplim,
 pl_imppar_reflink,pl_ratror_reflink,pl_ratdor_reflink,pl_trandur_reflink from pscomppars
Optional `ref` (task 012): the archive refstr when a/R★, Rp/R★, b and T14 all
come from one reference, so Sight.transit can say which paper its parameter set
is from. Rows without the reflink columns pack exactly as before.
"""
from pathlib import Path
import sys,csv,json,math,re
d=Path(__file__).resolve().parents[1]/'dist'
planets=json.loads((d/'planets.json').read_text())
out={}
with open(sys.argv[1]) as f:
 for r in csv.DictReader(f):
  name=r['pl_name']
  if name not in planets: continue
  p={}
  if r['tran_flag']=='1':p['transit']=True
  if r['pl_orbincllim'] not in ('','0'):p['limit']=True
  for key,field,maxval in [('b','imppar',100),('k','ratror',1),('a','ratdor',1000000),('hours','trandur',1000),('depth','trandep',100)]:
   col='pl_'+field
   if not r[col] or r[col+'lim'] not in ('0',''):continue
   x=float(r[col])
   if key=='b':x=abs(x)
   if math.isfinite(x) and x<=maxval and (key=='b' or x>0):p[key]=x
  refs={m.group(1) for c in ('imppar','ratror','ratdor','trandur') for m in [re.search(r'refstr=(\w+)',r.get('pl_'+c+'_reflink') or '')] if m}
  cols=[c for c in ('imppar','ratror','ratdor','trandur') if r.get('pl_'+c+'_reflink')]
  if p.get('transit') and len(cols)==4 and len(refs)==1:p['ref']=refs.pop()
  out[name]=p
assert set(out)==set(planets)
(d/'sightlines.js').write_text('// NASA Exoplanet Archive PSCompPars. See scripts/pack-sightlines.py\nconst Sightlines='+json.dumps(out,sort_keys=True,separators=(',',':'))+';\n')
