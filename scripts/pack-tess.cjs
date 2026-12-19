// node scripts/pack-tess.cjs ../tics.csv ../tess
// TIC map from NASA Exoplanet Archive PS (default_flag=1,tran_flag=1,
// sy_vmag<14 OR sy_gaiamag<14). .key files contain [planet, MAST S3 key].
// Original public products are linked in tess.json for reproducibility.
const fs=require('node:fs'),path=require('node:path'),dir=path.resolve(__dirname,'../dist/explorer/research');
const m=require(dir+'/transits.js'),L=require(dir+'/science.js'),catalog=require(dir+'/targets.json').records.map(L.target);
const [csv,root]=process.argv.slice(2);
const tic=Object.fromEntries([...fs.readFileSync(csv,'utf8').matchAll(/"([^"]+)","TIC (\d+)"/g)].map(a=>a.slice(1)));
const out={},data={};let n=0,points=0;
for(const p of catalog){
 const id=tic[p.name];if(!id)continue;
 const file=path.join(root,id.padStart(16,'0'));
 const item=out[p.name]={tic:id};
 if(!fs.existsSync(file+'.key'))continue;
 const [name,key]=JSON.parse(fs.readFileSync(file+'.key'));
 if(name!==p.name)continue;
 let a;
 try{a=m.tess(Uint8Array.from(fs.readFileSync(file+'.fits')).buffer,id,p)}
 catch(err){console.log(p.name,err.message);continue}
 item.key=key;item.sector=a.sector;item.cycles=a.events.map(r=>r.cycle);
 data[p.name]=a.events;
 n+=a.events.length;points+=a.events.reduce((x,v)=>x+v.rows.length,0)
}
console.log('TIC matches, hosts, events, points, bytes',Object.keys(out).length,Object.keys(data).length,n,points,JSON.stringify(data).length);
if(!data['HD 189733 b'])throw Error('Missing test target')
const parts=[{},{}];
Object.keys(data).forEach((name,i)=>{const part=i%2;parts[part][name]=data[name];out[name].part=part});
for(const [file,value] of [['tess',out],['windows-0',parts[0]],['windows-1',parts[1]]])fs.writeFileSync(path.join(dir,file+'.json'),JSON.stringify(value))
