// Task 036: the Sol map manifest, the shipped files and the tier selection of SolMaps.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../dist/explorer/sol/'),manifest=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8'));
const MB=1024*1024,TOTAL_2048_MAX=12*MB;
// 4096 only where the source resolves it; Earth clouds (2048 source) and Jupiter (3601 source) stop at 2048.
const FOUR_K=new Set(['earth/color','earth/night','moon/color','mars/color']);
function webpSize(file){
 const b=fs.readFileSync(file);
 assert.equal(b.toString('latin1',0,4),'RIFF');assert.equal(b.toString('latin1',8,12),'WEBP');
 const f=b.toString('latin1',12,16);
 if(f==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
 if(f==='VP8L'){const v=b.readUInt32LE(21);return [(v&0x3fff)+1,((v>>14)&0x3fff)+1]}
 if(f==='VP8X')return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
 throw Error('webp '+f)
}
const listed=new Set(['manifest.json']),totals={};
let layers=0;
for(const [body,{layers:L}] of Object.entries(manifest.bodies))for(const [layer,e] of Object.entries(L)){
 layers++;
 for(const f of ['source','mission','licence','url','retrieved','credit'])assert(typeof e[f]==='string'&&e[f].length>3,body+'/'+layer+' lacks '+f);
 assert(/^https:\/\//.test(e.url),body+' url');
 assert(/public domain/i.test(e.licence),body+'/'+layer+' licence must be public domain: '+e.licence);
 assert(/^\d{4}-\d\d-\d\d$/.test(e.retrieved));
 const tiers=Object.keys(e.tiers).map(Number).sort((a,b)=>a-b);
 assert(tiers.includes(1024)&&tiers.includes(2048),body+'/'+layer+' needs 1024 and 2048');
 assert.equal(tiers.includes(4096),FOUR_K.has(body+'/'+layer),body+'/'+layer+' 4096 tier policy');
 for(const t of tiers){
  const file=body+'-'+layer+'-'+t+'.webp';listed.add(file);
  const p=dir+file;assert(fs.existsSync(p),file+' missing');
  assert.equal(fs.statSync(p).size,e.tiers[t],file+' size differs from manifest');
  const [w,h]=webpSize(p);assert.deepEqual([w,h],[t,t/2],file+' must be '+t+'x'+t/2+' (2:1)');
  totals[t]=(totals[t]||0)+e.tiers[t]
 }
}
for(const f of fs.readdirSync(dir))assert(listed.has(f),f+' is shipped but not in the manifest');
assert(layers>=12);
assert(totals[2048]<TOTAL_2048_MAX,'2048 tier total '+totals[2048]+' over budget');
assert(totals[4096]<12*MB&&totals[1024]<4*MB);
// Offline pack: the manifest and the 1024 tier only.
const sw=fs.readFileSync(path.join(__dirname,'../dist/explorer/sw.js'),'utf8');
assert(sw.includes('/explorer/sol/manifest.json'));
for(const f of listed)if(f.endsWith('-1024.webp'))assert(sw.includes('/explorer/sol/'+f),f+' should be offline');
assert(!/sol\/[^']*-(2048|4096)\.webp/.test(sw),'2048/4096 tiers must stay out of the offline pack');
// Uranus and Neptune have no global map; Saturn has no verified primary-source map yet. They stay null, never invented.
for(const b of ['uranus','neptune','saturn'])assert(!manifest.bodies[b],b+' must not carry an unsourced map');

(async()=>{
 const SolMaps=require('../dist/explorer/sol-maps.js');
 let fetches=[];
 globalThis.fetch=async u=>{
  fetches.push(u);
  if(u.endsWith('manifest.json'))return {ok:true,json:async()=>manifest};
  if(u.includes('europa-color-2048')&&globalThis.failEuropa)return {ok:false,status:500};
  return {ok:true,blob:async()=>({u})}
 };
 globalThis.createImageBitmap=async blob=>({blob,closed:false,close(){this.closed=true}});
 const mem=v=>Object.defineProperty(globalThis,'navigator',{value:v==null?{}:{deviceMemory:v},configurable:true,writable:true});
 const dpr=1;
 await SolMaps.ready();
 // Tier choice: smallest tier covering PI*size*dpr, capped by memory. Unknown memory (Safari, iPad) caps at 2048.
 mem(null);
 assert.equal(SolMaps.tierFor('earth',200,'color',{dpr}),1024); // pi*200=628
 assert.equal(SolMaps.tierFor('earth',400,'color',{dpr}),2048); // 1257
 assert.equal(SolMaps.tierFor('earth',900,'color',{dpr}),2048); // wants 4096, capped
 assert.equal(SolMaps.tierFor('earth',900,'color',{dpr}),2048);
 mem(8);await SolMaps.ready();
 assert.equal(SolMaps.tierFor('earth',900,'color',{dpr}),4096);
 assert.equal(SolMaps.tierFor('earth',900,'color',{dpr,maxTier:2048}),2048);
 assert.equal(SolMaps.tierFor('earth',700,'color',{dpr:2}),4096);
 assert.equal(SolMaps.tierFor('io',3000,'color',{dpr}),2048,'no 4096 for Io');
 assert.equal(SolMaps.tierFor('jupiter',3000,'color',{dpr}),2048,'no 4096 for Jupiter');
 mem(1);assert.equal(SolMaps.tierFor('earth',900,'color',{dpr}),1024);
 mem(2);assert.equal(SolMaps.tierFor('mars',900,'color',{dpr}),2048);
 mem(null);
 assert.equal(SolMaps.tierFor('uranus',100),null);
 // get(): null for unknown, shared fetch, cache, upgrade, release.
 assert.equal(await SolMaps.get('neptune',300),null);
 assert.equal(await SolMaps.get('earth',300,{layer:'nonexistent'}),null);
 fetches=[];
 const [a,b]=await Promise.all([SolMaps.get('earth',200,{dpr}),SolMaps.get('earth',210,{dpr})]);
 assert(a&&a===b);assert.equal(fetches.filter(u=>u.includes('earth-color')).length,1,'concurrent callers share one fetch');
 assert(fetches[0].endsWith('earth-color-1024.webp'));
 const big=await SolMaps.get('earth',500,{dpr});assert(big&&big!==a);
 assert.equal(await SolMaps.get('earth',200,{dpr}),big,'a cached larger tier answers a smaller request');
 const night=await SolMaps.get('earth',400,{layer:'night',dpr});assert(night);
 assert.deepEqual(SolMaps.layers('earth').sort(),['clouds','color','night']);
 assert(SolMaps.credit('moon')&&/LRO/.test(SolMaps.credit('moon')));
 assert.equal(SolMaps.credit('saturn'),null);
 assert.equal(SolMaps.info('venus').licence.includes('Public domain'),true);
 assert(/radar/i.test(SolMaps.info('venus').note),'Venus must be labelled radar');
 await SolMaps.release('earth');assert(big.closed&&night.closed);
 assert(SolMaps.cached().every(c=>!c.key.startsWith('earth/')));
 const moon=await SolMaps.get('moon',300,{dpr});assert(moon&&!moon.closed);
 await SolMaps.release('earth');assert(!moon.closed,'release(body) leaves other bodies');
 await SolMaps.release();assert(moon.closed);assert.equal(SolMaps.cached().length,0);
 // A failed fetch resolves null and is not cached.
 globalThis.failEuropa=true;
 assert.equal(await SolMaps.get('europa',400,{dpr}),null);
 assert.equal(SolMaps.cached().length,0);
 console.log('sol maps: '+layers+' layers, 1024/2048/4096 totals '+[1024,2048,4096].map(t=>(totals[t]/MB).toFixed(2)+' MB').join(' / ')+', tier selection, caching and release verified')
})().catch(e=>{console.error(e);process.exit(1)});
