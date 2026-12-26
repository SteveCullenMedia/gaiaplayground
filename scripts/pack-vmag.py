"""Add the host's catalog V magnitude (sy_vmag) to dist/planets.json, changing nothing else.
Source: NASA Exoplanet Archive, Planetary Systems Composite Parameters table (pscomppars), column sy_vmag
(V, Johnson), doi:10.26133/NEA13. Accessed 2026-12-26. Run after scripts/pack-planets.py:
  curl -G https://exoplanetarchive.ipac.caltech.edu/TAP/sync --data-urlencode \\
    'query=select pl_name,hostname,sy_vmag from pscomppars' -d format=csv -o vmag.csv
  python3 scripts/pack-vmag.py vmag.csv
Planets the archive gives no sy_vmag keep no field: Research shows its labelled placeholder for them.
"""
from pathlib import Path
import csv,json,math,sys
path=Path(__file__).resolve().parent.parent/'dist/planets.json'
with open(sys.argv[1],encoding='utf-8') as f:
 mags={r['pl_name']:float(r['sy_vmag']) for r in csv.DictReader(f) if r['sy_vmag']}
out=json.loads(path.read_text(encoding='utf-8'))
for name,p in out.items():
 p.pop('sy_vmag',None)
 v=mags.get(name)
 if v is not None:
  assert math.isfinite(v)
  p['sy_vmag']=round(v,3)
path.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(sum('sy_vmag' in p for p in out.values()),'of',len(out),'planets have a V magnitude')
