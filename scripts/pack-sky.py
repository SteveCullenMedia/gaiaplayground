"""python scripts/pack-sky.py hygdata_v41.csv
HYG 4.1 by David Nash / Astronexus, CC BY-SA 4.0.
https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT
Retain V < 7.5, omit the Sun. Cartesian components in pc, pc/year, V, B-V, HIP.
"""
from pathlib import Path
import sys,csv,json,struct,math
dist=Path(__file__).resolve().parent.parent/'dist'
data=[]
with open(sys.argv[1],encoding='utf8') as f:
 for r in csv.DictReader(f):
  if r['id']=='0' or float(r['mag'])>=7.5:continue
  pos=[float(r[x]) for x in ['x','y','z']]
  v=[float(r[x] or 0) for x in ['vx','vy','vz']] if float(r['dist'])<99990 else [0]*3
  data.append([float(r['mag']),r['proper'],int(r['hip'] or 0),*pos,*v,float(r['ci'] or .5)])
data.sort()
names={}
raw=bytearray()
for i,(mag,name,hip,x,y,z,vx,vy,vz,ci) in enumerate(data):
 if name:names[i]=name
 raw.extend(struct.pack('<8fI',x,y,z,vx,vy,vz,mag,ci,hip))
assert len(data)==25570
for j in range(2):(dist/f'hyg-{j}.bin').write_bytes(raw[len(raw)*j//2:len(raw)*(j+1)//2])
(dist/'hyg.json').write_text(json.dumps(dict(names=names,license='HYG v4.1 · David Nash / Astronexus · https://github.com/astronexus/HYG-Database · CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/ · Selected V < 7.5, repacked Cartesian data and names, unknown distances held fixed.'),ensure_ascii=False,separators=(',',':')))
