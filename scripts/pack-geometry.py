"""NASA Exoplanet Archive TAP/sync CSV inputs in order
select pl_name,pl_orblper,pl_orblperlim,pl_orbeccen,pl_orbeccenlim,pl_tranmid,pl_orbper from pscomppars
select pl_name,pl_tranmid,pl_orbper,pl_tranmiderr1,pl_orbpererr1,pl_tsystemref from ps where tran_flag=1 and pl_tranmid is not null and pl_orbper>0
"""
import csv,sys,json,math
from pathlib import Path
d=Path(__file__).resolve().parents[1]/'dist'
planets=json.loads((d/'planets.json').read_text())
angles,epochs,err={},{},{}
for p in csv.DictReader(open(sys.argv[1])):
 n=p['pl_name']
 if n in planets and p['pl_orblperlim']=='0' and p['pl_orbeccenlim']=='0' and 0<float(p['pl_orbeccen'])<1 and planets[n].get('e')==float(p['pl_orbeccen']):
  angles[n]=float(p['pl_orblper'])
for p in csv.DictReader(open(sys.argv[2])):
 n=p['pl_name']
 if n not in planets or p['pl_tsystemref']!='BJD-TDB':continue
 a,b,c,f=[float(p[k] or 0) for k in ['pl_tranmid','pl_orbper','pl_tranmiderr1','pl_orbpererr1']]
 if not (2400000<a<2490000 and b>0 and c>0 and f>0):continue
 score=math.hypot(c,(2461400-a)*f/b)
 if score<err.get(n,1e6):err[n]=score;epochs[n]=[a,b]
tess={n:[v['part'],v['sector']] for n,v in json.loads((d/'explorer/research/tess.json').read_text()).items() if v.get('cycles') and n in planets}
print(len(angles),len(epochs),len(tess))
(d/'geometry.js').write_text('// See scripts/pack-geometry.py\nconst OrbitData='+json.dumps(dict(angles=angles,epochs=epochs,tess=tess),separators=(',',':'),sort_keys=True)+';\n')
