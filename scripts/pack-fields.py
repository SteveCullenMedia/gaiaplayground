"""Pack Gaia DR3 search fields. python scripts/pack-fields.py output-cache/"""
import csv,json,subprocess,math,struct,os,sys,time
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'dist/explorer/research'
records=json.loads((base/'targets.json').read_text())['records']
folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True)
coords={r[1]:r[2:4] for r in records}
def fetch(hosts):
 query="SELECT source_id,ra,dec,phot_g_mean_mag,bp_rp,phot_variable_flag FROM gaiadr3.gaia_source WHERE phot_g_mean_mag<14 AND ("+' OR '.join("1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',%s,%s,0.78))"%tuple(coords[h]) for h in hosts)+")"
 import hashlib
 path=folder/(hashlib.sha256(query.encode()).hexdigest()[:16]+'.csv')
 if not path.exists():
  cmd=['curl','-fsSL','--max-time','75','-G','https://gea.esac.esa.int/tap-server/tap/sync','--data-urlencode','QUERY='+query,'-d','REQUEST=doQuery&LANG=ADQL&FORMAT=csv&MAXREC=100000']
  if os.getenv('SSL_CERT_FILE'):cmd.extend(['--cacert',os.environ['SSL_CERT_FILE']])
  data=subprocess.check_output(cmd)
  if not data.startswith(b'source_id,'):raise ValueError(data[:200])
  path.write_bytes(data)
  time.sleep(.5)
 rows=list(csv.reader(path.open()))[1:]
 for h in hosts:
  ra,dec=coords[h]
  def unit(x):return math.radians(float(x))
  s,c=math.sin(unit(dec)),math.cos(unit(dec))
  field=[]
  for id,a,b,g,col,var in rows:
   da=unit(float(a)-ra)
   v=math.sin(unit(b));w=math.cos(unit(b))
   z=s*v+c*w*math.cos(da)
   if z<math.cos(unit(.78)):continue
   x=-math.degrees(w*math.sin(da)/z);y=-math.degrees(c*v-s*w*math.cos(da))/z
   field.append((float(g),x,y,col,var))
  assert field,h
  out=bytearray()
  for g,x,y,col,var in sorted(field)[:320]:
   out.extend(struct.pack('<hhBb',round(x*36000),round(y*36000),max(0,round(g*8))+(128 if var=='VARIABLE' else 0),max(-127,min(127,round(float(col)*25))) if col else -128))
  (folder/(h.replace('/','_')+'.bin')).write_bytes(out)
names=list(coords)
def collect(group):
 if all((folder/(h.replace('/','_')+'.bin')).exists() for h in group):return
 try:fetch(group)
 except Exception:
  if len(group)<2:raise
  k=len(group)//2
  collect(group[:k]);collect(group[k:])
for i in range(0,len(names),7):
 group=names[i:i+7]
 try:collect(group)
 except Exception as e:print(i,str(e)[:240],flush=True);continue
 print(i,len(names),flush=True)
raw=bytearray();index={}
for h in names:
 f=folder/(h.replace('/','_')+'.bin')
 if not f.exists():continue
 data=f.read_bytes();index[h]=[len(raw),len(data)];raw.extend(data)
print(len(index),len(raw))
if len(index)!=len(coords):sys.exit(1)
(base/'fields.bin').write_bytes(raw)
(base/'field-index.json').write_text(json.dumps(index,separators=(',',':')))
