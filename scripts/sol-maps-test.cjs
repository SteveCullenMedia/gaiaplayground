// Task 036: the Sol map manifest, the shipped files and the tier selection of SolMaps.
// Task 044: the memory budget, LRU release, retry and backoff, and recovery after offline. These run in Node against
// mocked fetch, createImageBitmap and a mocked renderer: they test the rules, not any device's memory or speed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../dist/explorer/sol/'),manifest=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8'));
const MB=1024*1024,TOTAL_2048_MAX=12*MB;
// 4096 only where the source resolves it (Jupiter's is 3601 wide) and relief, whose finer levels are the zoom tiles.
const FOUR_K=new Set(['earth/color','earth/night','earth/cloudday','earth/water','moon/color','mars/color']);
// Task 047. Hubble's maps are 721 px wide, so a 2048 file would add nothing. CC BY needs its attribution in the credit.
const ONLY_1K=new Set(['uranus/color','neptune/color']);
const MOONS=['mimas','enceladus','tethys','dione','rhea','iapetus'];
const NEW=['pluto/color','charon/color','titan/infrared',...MOONS.map(m=>m+'/color'),'triton/color','uranus/color','neptune/color'];
function webpSize(file){
 const b=fs.readFileSync(file);
 assert.equal(b.toString('latin1',0,4),'RIFF');assert.equal(b.toString('latin1',8,12),'WEBP');
 const f=b.toString('latin1',12,16);
 if(f==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
 if(f==='VP8L'){const v=b.readUInt32LE(21);return [(v&0x3fff)+1,((v>>14)&0x3fff)+1]}
 if(f==='VP8X')return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
 throw Error('webp '+f)
}
const listed=new Set(['manifest.json','saturn-rings.js','small-bodies.json']), // the ring profile is a script (task 049); the orbit list is task 066's
 totals={};
let layers=0;
for(const [body,{layers:L}] of Object.entries(manifest.bodies))for(const [layer,e] of Object.entries(L)){
 layers++;
 for(const f of ['source','mission','licence','url','retrieved','credit'])assert(typeof e[f]==='string'&&e[f].length>3,body+'/'+layer+' lacks '+f);
 assert(/^https:\/\//.test(e.url),body+' url');
 if(ONLY_1K.has(body+'/'+layer))assert(/^CC BY 4\.0 /.test(e.licence)&&/CC BY 4\.0/.test(e.credit)&&/NASA, ESA/.test(e.credit)&&/10\.17909\/T9G593/.test(e.credit),body+' needs the CC BY licence and attribution');
 // Task 066: the Dawn mosaics' USGS records state no restriction and ask for citation; they do not say "public domain".
 else if(body==='ceres'||body==='vesta')assert(/cite the authors/.test(e.licence)&&/NASA\/JPL-Caltech\/UCLA\/MPS\/DLR\/IDA/.test(e.credit),body+' needs the Dawn credit');
 else assert(/public domain/i.test(e.licence),body+'/'+layer+' licence must be public domain: '+e.licence);
 assert(/^\d{4}-\d\d-\d\d$/.test(e.retrieved));
 const tiers=Object.keys(e.tiers).map(Number).sort((a,b)=>a-b);
 if(ONLY_1K.has(body+'/'+layer))assert.deepEqual(tiers,[1024],body+' source is narrower than 1024');
 else assert(tiers.includes(1024)&&tiers.includes(2048),body+'/'+layer+' needs 1024 and 2048');
 assert.equal(tiers.includes(4096),FOUR_K.has(body+'/'+layer),body+'/'+layer+' 4096 tier policy');
 for(const t of tiers){
  const file=body+'-'+layer+'-'+t+'.webp';listed.add(file);
  const p=dir+file;assert(fs.existsSync(p),file+' missing');
  assert.equal(fs.statSync(p).size,e.tiers[t],file+' size differs from manifest');
  const [w,h]=webpSize(p);assert.deepEqual([w,h],[t,e.aspect===1?t:t/2],file+' must be '+t+' wide and 2:1 (relief: two slopes, square)');assert.equal(e.aspect===1,layer==='relief');
  totals[t]=(totals[t]||0)+e.tiers[t]
 }
}
// Zoom tiles (task 048): every tile of a level is there, 520 px (relief: two slopes, 1040 tall), and outside the pack.
let tileBytes=0;
for(const [name,{levels}] of Object.entries(manifest.tiles))for(const [L,{files,bytes}] of Object.entries(levels)){
 const d=dir+'tiles/'+name.replace('/','-')+'/'+L+'/',n=2**L,list=fs.readdirSync(d);
 assert.equal(files,6*n*n);assert.equal(list.length,files);
 for(let f=0;f<6;f++)for(let y=0;y<n;y++)for(let x=0;x<n;x++)assert(list.includes(f+'-'+x+'-'+y+'.webp'),name+' '+L+' tile '+[f,x,y]);
 assert.deepEqual(webpSize(d+list[0]),[520,name.endsWith('relief')?1040:520]);
 assert.equal(list.reduce((s,f)=>s+fs.statSync(d+f).size,0),bytes,name+' bytes in the manifest');tileBytes+=bytes
}
assert(tileBytes<32*MB,'tiles '+tileBytes);
assert.equal(manifest.bodies.earth.layers.cloudday.date,'2026-09-22');assert.match(manifest.bodies.earth.layers.cloudday.note,/DERIVED from one real day, not today/);
for(const f of fs.readdirSync(dir).filter(f=>f!=='tiles'))assert(listed.has(f),f+' is shipped but not in the manifest');
assert(layers>=12);
assert(totals[2048]<TOTAL_2048_MAX,'2048 tier total '+totals[2048]+' over budget');
assert(!fs.readFileSync(path.join(__dirname,'../dist/explorer/sw.js'),'utf8').includes('sol/tiles'),'tiles stay out of the offline pack');
assert(totals[4096]<12*MB&&totals[1024]<4*MB);
// Offline pack: the manifest and the 1024 tier only.
const sw=fs.readFileSync(path.join(__dirname,'../dist/explorer/sw.js'),'utf8');
assert(sw.includes('/explorer/sol/manifest.json'));
for(const f of listed)if(f.endsWith('-1024.webp'))assert(sw.includes('/explorer/sol/'+f),f+' should be offline');
assert(!/sol\/[^']*-(2048|4096)\.webp/.test(sw),'2048/4096 tiers must stay out of the offline pack');
assert(sw.includes('/explorer/sol/saturn-rings.js'),'the ring profile works offline');
// Task 047: every new entry states what it shows, where it came from and how much of the globe was never imaged.
for(const id of NEW){
 const [body,layer]=id.split('/'),e=manifest.bodies[body]?.layers?.[layer];assert(e,id+' missing');
 assert(e.retrieved==='2026-12-26'&&e.note.length>40&&e.credit.startsWith(body[0].toUpperCase()+body.slice(1)+': '),id+' caption, date or credit');
 assert(/^[0-9a-f]{64}$/.test(e.sourceSha256),id+' source hash');
 assert(e.noData>=0&&e.noData<.6&&(e.noData<.001||e.note.includes((+(e.noData*100).toFixed(1))+' % of the globe was never imaged')),id+' must state its gap');
}
for(const b of ['pluto','charon','triton','uranus','neptune'])assert(manifest.bodies[b].layers.color.noData>.1,b+' has a large unimaged area');
assert.match(manifest.bodies.pluto.layers.color.note,/not what an eye would see/);
for(const m of MOONS)assert.match(manifest.bodies[m].layers.color.note,/^ENHANCED colour/);
// Titan's ground is only seen in the infrared: never its default 'color' layer.
assert.deepEqual(Object.keys(manifest.bodies.titan.layers),['infrared']);assert.match(manifest.bodies.titan.layers.infrared.note,/938 nm.*NOT what an eye would see/);
// Bodies with no map stay null, never invented.
for(const b of ['eros','phobos','deimos'])assert(!manifest.bodies[b],b+' must not carry an unsourced map');
// Task 066: Ceres, Vesta and Bennu have sourced mosaics, and say what they never saw.
assert(manifest.bodies.bennu.layers.color.noData>.1);assert.match(manifest.bodies.bennu.layers.color.note,/never imaged/);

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
 assert.equal(SolMaps.tierFor('phobos',100),null);
 assert.equal(SolMaps.tierFor('uranus',3000,'color',{dpr}),1024,'only one tier');
 assert.equal(SolMaps.tierFor('dione',3000,'color',{dpr}),2048);assert.equal(SolMaps.tierFor('titan',300),null,'no color layer for Titan');
 assert.equal(await SolMaps.get('titan',300),null);assert.equal(SolMaps.has('titan','infrared'),true);
 // get(): null for unknown, shared fetch, cache, upgrade, release.
 assert.equal(await SolMaps.get('phobos',300),null);
 assert.equal(await SolMaps.get('earth',300,{layer:'nonexistent'}),null);
 fetches=[];
 const [a,b]=await Promise.all([SolMaps.get('earth',200,{dpr}),SolMaps.get('earth',210,{dpr})]);
 assert(a&&a===b);assert.equal(fetches.filter(u=>u.includes('earth-color')).length,1,'concurrent callers share one fetch');
 assert(fetches[0].endsWith('earth-color-1024.webp'));
 const big=await SolMaps.get('earth',500,{dpr});assert(big&&big!==a);
 assert.equal(await SolMaps.get('earth',200,{dpr}),big,'a cached larger tier answers a smaller request');
 const night=await SolMaps.get('earth',400,{layer:'night',dpr});assert(night);
 assert.deepEqual(SolMaps.layers('earth').sort(),['cloudday','color','night','relief','water']);
 assert(SolMaps.credit('moon')&&/LRO/.test(SolMaps.credit('moon')));
 // Saturn (task 049): the PDS Cassini map, its date, its missing latitudes and the turned label are all stated.
 assert.match(SolMaps.credit('saturn'),/Cassini ISS.*11 Aug 2011.*Trammell.*PDS/);assert.match(SolMaps.info('saturn').url,/10\.17189\/rkkb-6y30/);
 assert.match(SolMaps.info('saturn').note,/2011.*No data near the poles.*filled with smooth tone.*label/);
 assert.equal(SolMaps.credit('phobos'),null);assert.equal(SolMaps.tierFor('saturn',3000,'color',{dpr}),2048,'no 4096 for Saturn');
 assert.equal(SolMaps.info('venus').licence.includes('Public domain'),true);
 assert(/radar/i.test(SolMaps.info('venus').note),'Venus must be labelled radar');
 await SolMaps.release('earth');assert(big.closed&&night.closed);
 assert(SolMaps.cached().every(c=>!c.key.startsWith('earth/')));
 const moon=await SolMaps.get('moon',300,{dpr});assert(moon&&!moon.closed);
 await SolMaps.release('earth');assert(!moon.closed,'release(body) leaves other bodies');
 await SolMaps.release();assert(moon.closed);assert.equal(SolMaps.cached().length,0);
 // ---- Task 044 ----------------------------------------------------------------------------------------------
 const sizeOf=u=>+u.match(/-(\d+)\.webp$/)[1];
 const open=new Set();   // every bitmap created and not yet closed: the mock's own ledger, independent of budget()
 let slow=0;
 let fail=()=>null;      // url -> HTTP status, 'network', or null to succeed
 globalThis.fetch=async u=>{
  fetches.push(u);
  const f=fail(u);
  if(slow)await new Promise(r=>setTimeout(r,slow));
  if(f==='network')throw TypeError('Failed to fetch');
  if(f)return {ok:false,status:f};
  if(u.endsWith('manifest.json'))return {ok:true,json:async()=>manifest};
  return {ok:true,blob:async()=>({u})}
 };
 globalThis.createImageBitmap=async blob=>{const w=sizeOf(blob.u),img={width:w,height:w/2,closed:false,close(){this.closed=true;open.delete(this)}};open.add(img);return img};
 const tick=(ms=5)=>new Promise(r=>setTimeout(r,ms));
 const fresh=()=>{delete require.cache[require.resolve('../dist/explorer/sol-maps.js')];const m=require('../dist/explorer/sol-maps.js');m.setBackoff([1,1]);open.clear();fetches=[];return m};
 const COST=t=>t*(t/2)*4+Math.min(t,2048)**2/2*16;
 assert.equal(COST(1024),10*MB);assert.equal(COST(2048),40*MB);

 // The device rule: budget by class, and 4096 only with 8 GB reported or "high detail".
 {
  const M=fresh();await M.ready();
  const at=(m,detail)=>{mem(m);M.setDetail(detail||'auto');return [M.budget().limit/MB,M.tierFor('earth',3000,'color',{dpr:1})]};
  assert.deepEqual(at(null),[192,2048],'Safari and iPad report no deviceMemory');
  assert.deepEqual(at(1),[64,1024]);assert.deepEqual(at(2),[128,2048]);assert.deepEqual(at(4),[256,2048],'4 GB is not enough for 4096');
  assert.deepEqual(at(8),[384,4096]);assert.deepEqual(at(null,'high'),[512,4096]);
  mem(null);M.setDetail('auto')
 }
 // LRU order: bitmaps of maps not on screen go first, oldest first; the renderer's copies stay counted.
 {
  const M=fresh();M.setBudget(36*MB);
  const moon=await M.get('moon',300,{dpr}),mars=await M.get('mars',300,{dpr}),io=await M.get('io',300,{dpr});
  assert.equal(M.budget().used,30*MB);await tick();
  await M.get('moon',300,{dpr});await tick();   // moon is now the most recently used
  const europa=await M.get('europa',300,{dpr});
  assert(mars.closed&&io.closed,'the two oldest bitmaps were released');
  assert(!moon.closed&&!europa.closed);
  assert.equal(M.budget().used,36*MB);assert.equal(M.budget().evictions,2);
  // Nothing has been drawn, so the renderer's copies are not asked for: the next map is refused, not forced in.
  assert.equal(await M.get('mercury',300,{dpr}),null);
  assert.deepEqual(M.status().refused,[{body:'mercury',layer:'color'}]);
  assert(M.budget().used<=36*MB&&M.budget().peak<=36*MB);
  // A released bitmap is decoded again when asked for, without being charged twice.
  M.setBudget(60*MB);
  const again=await M.get('mars',300,{dpr});assert(again&&!again.closed&&again!==mars);
  assert.equal(M.budget().used,38*MB,'mars 10, io copy 8, moon and europa 10 each');
  M.external('star-gl',7*MB);assert.equal(M.budget().used,45*MB);M.external('star-gl',0);assert.equal(M.budget().used,38*MB)
 }
 // On screen is never evicted or released; a map in a caller's hands is not evicted.
 {
  const M=fresh();M.setBudget(32*MB);let asked=0;
  M.onPressure(()=>{asked++;M.release();return true});
  const moon=await M.get('moon',300,{dpr}),mars=await M.get('mars',300,{dpr}),io=await M.get('io',300,{dpr});
  M.touch('moon');M.touch('mars');M.touch('io');M.touch('europa');await tick();
  assert.equal(await M.get('europa',300,{dpr}),null,'everything else is on screen, so nothing is released');
  assert.equal(asked,0);assert(!moon.closed&&!mars.closed&&!io.closed);
  M.touch('moon');M.touch('europa');await tick();
  assert(await M.get('europa',300,{dpr}),'mars and io left the screen');
  assert.equal(asked,1,'bitmaps alone were too little, so the renderer was asked to release its copies');
  assert.equal(M.budget().reclaims,1);assert(M.budget().used<=32*MB)
 }
 // Task 048: with onEvict only as many off-screen bodies as needed are let go, longest unseen first, and one at a time.
 {
  const M=fresh();M.setBudget(32*MB);const gone=[];M.onEvict(id=>{gone.push(id);return true});M.onPressure(()=>{throw Error('not needed')});
  for(const b of ['moon','mars','io'])await M.get(b,300,{dpr});
  M.touch('moon');M.touch('mars');M.touch('io');await tick();M.touch('moon');await tick();M.touch('europa');await tick();
  assert(await M.get('europa',300,{dpr}));
  assert.deepEqual(gone,['mars'],'one body was enough');assert(M.budget().used<=32*MB);assert.equal(M.budget().reclaims,1);
  assert.deepEqual(M.cached().map(c=>c.key).sort(),['europa/color','io/color','moon/color'])
 }
 // A GPU copy is charged as one (bytes per pixel given), at its full size, and settle() closes the bitmap under it.
 {
  const M=fresh();await M.ready();const o={layer:'cloudday',dpr,copy:4/3};
  assert.equal(M.tierFor('earth',3000,'cloudday',o),4096,'a one-channel texture may be 4096 where a colour map stops at 2048');
  assert.equal(M.tierFor('earth',3000,'color',{dpr,copy:16/3}),2048);
  const c=await M.get('earth',3000,o);await tick();M.settle('earth','cloudday');
  assert(c.closed);assert.equal(Math.round(M.budget().used/MB*3),32,'4096 x 2048 at 4/3 bytes')
 }
 // A scripted Sol tour with a mock renderer that keeps a copy per layer, as sol.js does. After every stop, both
 // SolMaps' own count and the mock's independent count of live bitmaps plus copies are within the budget.
 const tours=[];
 for(const [name,memory,detail] of [['iPad (no deviceMemory)',null],['2 GB',2],['1 GB',1],['8 GB',8],['high detail',null,'high']]){
  const M=fresh();await M.ready();mem(memory);M.setDetail(detail||'auto');
  const copies=new Map(),held=new Map();   // the renderer: body/layer -> bytes, body -> requested size
  M.onPressure(()=>{copies.clear();held.clear();M.release();return true});
  const want=(body,size)=>{
   if((held.get(body)||0)>=size)return [];
   held.set(body,size);
   return M.layers(body).map(async layer=>{
    copies.delete(body+'/'+layer);
    const img=await M.get(body,size,{layer,dpr,maxTier:2048});
    if(img&&held.get(body)===size)copies.set(body+'/'+layer,img.width*img.height*16)
   })
  };
  const stops=[['earth',['moon']],['mars',[]],['mercury',[]],['venus',[]],['jupiter',['io','europa','ganymede','callisto']],['earth',['moon']],['moon',['earth']]];
  let most=0;
  const check=label=>{
   const b=M.budget(),live=[...open].reduce((n,i)=>n+i.width*i.height*4,0)+[...copies.values()].reduce((a,c)=>a+c,0);
   assert(b.used<=b.limit,name+' '+label+': counted '+(b.used/MB)+' MB over '+(b.limit/MB));
   assert(b.peak<=b.limit,name+' '+label+': peak '+(b.peak/MB)+' MB over '+(b.limit/MB));
   assert(live<=b.limit,name+' '+label+': mock ledger '+(live/MB)+' MB over '+(b.limit/MB));
   most=Math.max(most,live)
  };
  for(let lap=0;lap<2;lap++)for(const [focus,others] of stops){
   // the whole system, small, then a close-up of one body with its moons
   for(const body of [focus,...others])M.touch(body);
   await Promise.all([focus,...others].flatMap(b=>want(b,200)));await tick();check(focus+' wide');
   for(const body of [focus,...others])M.touch(body);
   await Promise.all(want(focus,900));await tick();check(focus+' close')
  }
  const b=M.budget();
  tours.push(name+' '+(most/MB).toFixed(0)+'/'+(b.limit/MB)+' MB, '+b.reclaims+' releases, '+b.downgrades+' smaller tiers');
  M.setDetail('auto');mem(null)
 }
 // A transient failure retries with backoff, then succeeds.
 {
  const M=fresh();M.setBackoff([20,40]);await M.ready();
  const times=[];let n=0;
  fail=u=>{if(!u.includes('moon-color'))return null;times.push(Date.now());return ++n<3?503:null};
  const moon=await M.get('moon',300,{dpr});
  assert(moon);assert.equal(times.length,3);assert.equal(M.budget().retries,2);
  assert(times[1]-times[0]>=15&&times[2]-times[1]>=35,'waits grow: '+(times[1]-times[0])+', '+(times[2]-times[1]));
  // A network error is retried too; a file that is not there is not.
  n=0;fail=u=>u.includes('mars-color')?(++n<2?'network':null):u.includes('io-color')?404:null;
  assert(await M.get('mars',300,{dpr}));assert.equal(n,2);
  fetches=[];assert.equal(await M.get('io',300,{dpr}),null);assert.equal(fetches.length,1,'404 is final')
 }
 // A larger tier that fails falls back to a smaller one; every tier failing gives null and a "map unavailable" credit.
 {
  const M=fresh();await M.ready();
  fail=u=>u.includes('europa-color-2048')?500:null;
  const e=await M.get('europa',400,{dpr});
  assert.equal(e.width,1024,'the 1024 set (offline pack) stands in');assert.equal(M.budget().used,10*MB);
  fail=u=>u.includes('.webp')?'network':null;
  assert.equal(await M.get('io',300,{dpr}),null);
  assert.deepEqual(M.status().failed,[{body:'io',layer:'color'}]);
  assert.match(M.credit('io'),/^Map unavailable/);
  assert(!M.cached().some(c=>c.key==='io/color'));assert.equal(M.budget().used,10*MB,'a failed map is not charged');
  fetches=[];assert.equal(await M.get('io',300,{dpr}),null);assert.equal(fetches.length,0,'no hammering right after a failure');
  // A failed upgrade keeps the smaller map that already loaded.
  fail=()=>null;const g=await M.get('ganymede',300,{dpr});
  fail=u=>u.includes('ganymede')?'network':null;
  assert.equal(await M.get('ganymede',900,{dpr}),g);assert(!g.closed);assert.equal(M.budget().used,20*MB)
 }
 // Offline: no backoff wait. Back online, recover() asks the renderer to release and the maps load.
 {
  const M=fresh();await M.ready();let released=0,busy=true;
  M.onRecover(()=>{if(busy)return false;released++;M.release();return true});
  mem(null);navigator.onLine=false;fail=u=>u.includes('.webp')?'network':null;
  fetches=[];assert.equal(await M.get('moon',300,{dpr}),null);
  assert.equal(M.budget().retries,0,'offline: no point waiting');assert.equal(fetches.length,1);
  navigator.onLine=true;fail=()=>null;
  assert.equal(await M.recover(),false,'a film is running: asked later');assert.equal(M.status().failed.length,1);
  busy=false;assert.equal(await M.recover(),true);assert.equal(released,1);
  assert.deepEqual(M.status().failed,[]);assert(/LRO/.test(M.credit('moon')));
  assert(await M.get('moon',300,{dpr}))
 }
 // A manifest that failed to load is asked for again on recovery.
 {
  const M=fresh();let changed=0;M.onStatus(()=>changed++);M.onRecover(()=>true);
  fail=()=>'network';
  assert.equal(await M.get('moon',300,{dpr}),null);assert.equal(M.status().manifest,'unavailable');assert(changed>0);
  fail=()=>null;assert.equal(await M.recover(),true);
  assert.equal(M.status().manifest,'ready');assert(await M.get('moon',300,{dpr}))
 }
 // Releasing while a map is still loading leaves nothing open and nothing charged.
 {
  const M=fresh();await M.ready();
  await M.get('moon',300,{dpr});
  slow=20;
  const small=M.get('mars',300,{dpr}),large=M.get('mars',900,{dpr});
  await tick(2);assert.equal(M.budget().used,10*MB+40*MB+2*MB,'the loaded map, the larger one under way and the smaller bitmap it will replace');
  await M.release();await small;await large;await tick();slow=0;
  assert.equal(M.budget().used,0);assert.equal(open.size,0,'every bitmap closed')
 }
 console.log('sol maps: '+layers+' layers, 1024/2048/4096 totals '+[1024,2048,4096].map(t=>(totals[t]/MB).toFixed(2)+' MB').join(' / ')+', tier selection, caching and release verified');
 console.log('sol maps (mock renderer, not a device): budget held over a scripted tour ('+tours.join('; ')+'), LRU order, retry/backoff and recovery verified')
})().catch(e=>{console.error(e);process.exit(1)});
