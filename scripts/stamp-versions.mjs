// Content-hash cache busting for the Explorer and Research shells, and the offline pack list in the service worker.
//   node scripts/stamp-versions.mjs          rewrite the shells and dist/explorer/sw.js in place
//   node scripts/stamp-versions.mjs --check  change nothing; exit 1 and list what is stale (tools/check.sh runs this)
// Every local <script src> and <link rel="stylesheet" href> in a shell gets ?v=<first 8 hex of sha256(file)>.
// The precache list in sw.js is: both shells, every asset they load, then OFFLINE below. The cache name is a hash of
// that list together with each file's content hash, so any change to any listed file gives a new cache name.
// Idempotent: a second run changes nothing. Playground's own shell (dist/index.html) is never touched.
import {readFileSync,writeFileSync,existsSync,statSync,readdirSync} from 'fs';
import {createHash} from 'crypto';
import {join,dirname} from 'path';
import {fileURLToPath} from 'url';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
const SHELLS=['explorer/index.html','explorer/research/index.html'];
const SW='explorer/sw.js';
// Offline files that no shell tag names: pages, data, images and fonts fetched at runtime, and scripts loaded by code.
// Add a file here when Explorer fetches it and it should work offline.
const OFFLINE=[
 '/explorer/','/explorer/research/','/explorer/app.webmanifest',
 '/decode.js',
 ...['windows-0.json','windows-1.json','tess.json','targets.json','field-index.json','fields.bin','example.csv'].map(f=>'/explorer/research/'+f),
 '/explorer/sol/small-bodies.json',...['ceres','vesta','bennu'].map(b=>'/explorer/sol/'+b+'-color-1024.webp'),
 '/explorer/sol/manifest.json',...['callisto-color','earth-cloudday','earth-color','earth-night','earth-relief','earth-water','europa-color','ganymede-color','io-color','jupiter-color','mars-color','mercury-color','moon-color','moon-relief','saturn-color','venus-color','charon-color','dione-color','enceladus-color','iapetus-color','mimas-color','neptune-color','pluto-color','rhea-color','tethys-color','titan-infrared','triton-color','uranus-color'].map(f=>'/explorer/sol/'+f+'-1024.webp'),
 '/explorer/direct-images/index.json',...['2MASS-J12073346-3932539','51-Eri','AF-Lep','HD-95086','HR-8799','PDS-70','TWA-7','TYC-8998-760-1','bet-Pic','eps-Ind-A'].map(f=>'/explorer/direct-images/'+f+'.jpg'),
 // Variable stars (task 068): whatever scripts/pack-variables.py wrote.
 ...(existsSync(join(dist,'explorer/variables'))?readdirSync(join(dist,'explorer/variables')).filter(f=>f.endsWith('.json')).sort().map(f=>'/explorer/variables/'+f):[]),
 // Published spectra (task 061): whatever scripts/pack-spectra.py wrote.
 ...readdirSync(join(dist,'explorer/spectra')).filter(f=>f.endsWith('.json')).sort().map(f=>'/explorer/spectra/'+f),
 // Eclipse catalog (task 063), fetched when the viewer opens.
 '/explorer/eclipses.json',
 '/explorer/host-params-hosts.json','/explorer/host-params-planets.json','/explorer/limb-darkening.json',
 '/Inter_400Regular.ttf','/Inter_700Bold.ttf','/cullen-studios-logo-white.svg','/cullen-studios-mark-white.svg',
 '/low.jpg','/light-4k.jpg','/count-thumb.jpg','/light.jpg','/count.jpg','/sky.bin','/atlas.json','/explorer/discoveries.json','/hosts7.json','/planets.json','/discovery.json',
 '/local6/p0000.bin','/hyg.json','/hyg-0.bin','/hyg-1.bin',...Array.from({length:10},(_,i)=>'/fields/'+i+'.bin')
];

const hashes=new Map(),writes=new Map(),stale=[];
function fileOf(urlPath){
 const f=join(dist,urlPath.endsWith('/')?urlPath+'index.html':urlPath);
 if(!existsSync(f)||!statSync(f).isFile())throw Error('stamp-versions: '+urlPath+' does not exist under dist/');
 return f;
}
function hash(urlPath){
 // A shell rewritten in this run is hashed as written, so --check and a real run agree.
 const pending=writes.get((urlPath.endsWith('/')?urlPath+'index.html':urlPath).slice(1));
 if(!hashes.has(urlPath))hashes.set(urlPath,createHash('sha256').update(pending??readFileSync(fileOf(urlPath))).digest('hex').slice(0,8));
 return hashes.get(urlPath);
}
const local=u=>!/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);

const assets=[];
// Shells are stamped in order; a shell never loads another shell, so one pass reaches the fixed point.
for(const shell of SHELLS){
 const src=readFileSync(join(dist,shell),'utf8');
 const base=new URL(src.match(/<base\s+href="([^"]*)"/i)?.[1]??'.',new URL('https://x/'+shell));
 const out=src.replace(/<(script|link)\b[^>]*>/gi,tag=>{
  const isScript=/^<script/i.test(tag);
  if(!isScript&&!/\brel="stylesheet"/i.test(tag))return tag;
  return tag.replace(isScript?/\bsrc="([^"]+)"/i:/\bhref="([^"]+)"/i,(attr,value)=>{
   if(!local(value))return attr;
   const plain=value.replace(/[?#].*$/,''),path=new URL(plain,base).pathname;
   if(!assets.includes(path))assets.push(path);
   return attr.replace(value,plain+'?v='+hash(path));
  });
 });
 if(out!==src){stale.push(shell);writes.set(shell,out)}
}

const list=[...new Set([...OFFLINE.slice(0,3),...assets,...OFFLINE.slice(3)])];
const digest=createHash('sha256');
for(const p of list)digest.update(p+' '+hash(p)+'\n');
const tag='gx-travel-'+digest.digest('hex').slice(0,8);
const rows=[];for(let i=0;i<list.length;i+=6)rows.push(' '+list.slice(i,i+6).map(p=>"'"+p+"'").join(','));
const block='// <stamp> Generated by scripts/stamp-versions.mjs. Do not edit by hand: change the shells or its OFFLINE list.\n'
 +"const tag='"+tag+"',resources=[\n"+rows.join(',\n')+'\n];\n// </stamp>';
const sw=readFileSync(join(dist,SW),'utf8');
const marked=/\/\/ <stamp>[\s\S]*?\/\/ <\/stamp>/;
if(!marked.test(sw))throw Error('stamp-versions: '+SW+' has no // <stamp> ... // </stamp> block');
const swOut=sw.replace(marked,()=>block);
if(swOut!==sw){stale.push(SW);writes.set(SW,swOut)}

if(process.argv.includes('--check')){
 if(stale.length){console.log('stamp-versions: stale '+stale.join(', ')+'. Run: node scripts/stamp-versions.mjs');process.exit(1)}
 console.log('stamp-versions: up to date ('+list.length+' offline files, cache '+tag+')');
}else{
 for(const [f,s] of writes)writeFileSync(join(dist,f),s);
 console.log(stale.length?'stamp-versions: wrote '+stale.join(', ')+' (cache '+tag+')':'stamp-versions: nothing to change (cache '+tag+')');
}
