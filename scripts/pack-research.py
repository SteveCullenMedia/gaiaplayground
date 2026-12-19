"""python scripts/pack-research.py tap.csv 2026-12-19
NASA Exoplanet Archive TAP/sync, format=csv
select pl_name,hostname,ra,dec,sy_vmag,sy_gaiamag,pl_orbper,pl_orbpererr1,pl_orbpererr2,pl_tranmid,pl_tranmiderr1,pl_tranmiderr2,pl_trandur,pl_trandep,pl_tsystemref,pl_ratror,pl_refname,pl_pubdate,pl_trandurlim,pl_trandeplim,pl_ratrorlim from ps where tran_flag=1 and pl_tranmid is not null and pl_orbper>0 and (sy_vmag<13 or sy_gaiamag<13) order by pl_name
"""
import csv,math,sys,json,re,html
from pathlib import Path
def f(x):return float(x or 0)
d={}
for z in csv.DictReader(open(sys.argv[1])):
 if z['pl_tsystemref']!='BJD-TDB' or z['pl_trandurlim']!='0': continue
 p,t,h=f(z['pl_orbper']),f(z['pl_tranmid']),f(z['pl_trandur'])
 def err(k):return max(abs(f(z[k+'err1'])),abs(f(z[k+'err2'])))
 pe,te=err('pl_orbper'),err('pl_tranmid')
 dep=f(z['pl_trandep']) if z['pl_trandeplim']=='0' else 0
 depth=dep or (f(z['pl_ratror'])**2*100 if z['pl_ratrorlim']=='0' else 0)
 if not (pe and te and 0.1<depth<15 and 0<h<min(p*24,24) and 2400000<t<2480000 and z['ra'] and z['dec']):continue
 score=math.hypot(pe*(2461400-t)/p,te)
 name=z['pl_name']
 if name in d and score>=d[name][0]:continue
 src=html.unescape(re.sub('<[^>]+>','',z['pl_refname'])).strip()
 data=[name,z['hostname'],round(f(z['ra']),6),round(f(z['dec']),6),round(f(z['sy_vmag'] or z['sy_gaiamag']),2),'V' if z['sy_vmag'] else 'G',p,t,h,round(depth,4),pe,te,int(not dep),src]
 d[name]=(score,data)
assert 'HD 189733 b' in d and len(d)>100
out=Path(__file__).resolve().parents[1]/'dist/explorer/research/targets.json'
out.write_text(json.dumps({'date':sys.argv[2],'records':[d[k][1] for k in sorted(d)]},ensure_ascii=False,separators=(',',':')))
print(len(d),out.stat().st_size,d['HD 189733 b'])
