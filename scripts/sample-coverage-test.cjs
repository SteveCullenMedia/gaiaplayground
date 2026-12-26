// The nearest-star samples (dist/local6, first five pages): 150K, 300K and 500K are spheres around the Sun, the 1M
// covers the whole sky out to the edge where p1000 begins, hosts and named stars keep their rows.
// Reads the shipped files through the shipped decoder. Rebuild them with scripts/pack-local6.py (see its header).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist'),app=fs.readFileSync(path.join(dist,'app.js'),'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
const tiers=JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1]).slice(0,4);
const names=JSON.parse(app.match(/^names=(\{.*\});/m)[1]),hosts=JSON.parse(fs.readFileSync(path.join(dist,'hosts7.json')));
const CELLS=192,FLOOR=.75,LY=3.26156,SLACK=.01; // cells of equal area; share of the mean; ly per pc; packing error, pc
// The complete DR4 list within 100 pc holds 0.83 to 1.18 of the mean per cell, so .75 leaves room for the real sky.
const BYTES=[3006733,3056962,4054184,5082178,5060702]; // first published pages: transfer may not grow by more than 10 %
const IDS='921007fda146484866563b361c96d1e32b9c4c81edd3142f25b7d14a16cbb521'; // sorted source IDs of the 1M
const NAMED='2b9236700af5780a9f47c698f7dece00d2b01c2e1707dd7014aea8b2e7868ef5'; // IDs at the row numbers in `names`
(async()=>{
 let out;const self={postMessage:d=>{out=d}};
 vm.runInNewContext(fs.readFileSync(path.join(dist,'decode.js'),'utf8'),{self,Blob,Response,DecompressionStream});
 const N=1e6,ids=new BigUint64Array(N),far=new Float32Array(N),page0={};
 let start=0,j=0;
 for(const {path:url,n} of tiers.flatMap(t=>t.parts)){
  const [file,version]=url.split('?v='),gz=fs.readFileSync(path.join(dist,file)),raw=zlib.gunzipSync(gz);
  assert.equal(sha(raw).slice(0,8),version,file+': app.js names another version (cached pages would mix)');
  assert.ok(Math.abs(gz.length/BYTES[j++]-1)<.1,file+' size '+gz.length);
  await self.onmessage({data:[new Uint8Array(gz).buffer,n,start]});assert.ok(out,'decode '+file);
  const groups=new Uint32Array(out,0,4)[2],off=16+32*groups;
  const box=new Float32Array(out,16,8*groups),v=new Float32Array(out,off,7*n),s=new Int16Array(out,off,14*n),id=new BigUint64Array(out,off+28*n,n);
  assert.equal(groups,j<3?32:64);
  // Round trip: positions, photometry, scale and IDs go back to the exact bit planes in the file.
  const cols=new Uint8Array(29*n),put=(c,i,x)=>{cols[c*n+i]=x;cols[(c+1)*n+i]=x>>8},idBytes=new Uint8Array(id.buffer,id.byteOffset,8*n);
  for(let g=0;g<groups;g++){
   const [a,m,x,y,z,radius,speed,q]=box.subarray(8*g,8*g+8);
   for(let i=a;i<a+m;i++){
    const dx=v[7*i]-x,dy=v[7*i+1]-y,dz=v[7*i+2]-z,f=s[14*i+13]*.01;
    // Group bounds decide what is culled: a star outside them would vanish at the edge of the view.
    if(!(Math.hypot(dx,dy,dz)<=radius)||!(Math.hypot(s[14*i+6],s[14*i+7],s[14*i+8])*f<=speed+.03))assert.fail(file+' star outside its group '+i);
    put(0,i,Math.round(dx/q));put(2,i,Math.round(dy/q));put(4,i,Math.round(dz/q));
    put(14,i,s[14*i+10]/10);put(16,i,s[14*i+11]/10);put(18,i,s[14*i+12]);cols[20*n+i]=s[14*i+13];
    for(let k=0;k<8;k++)cols[(21+k)*n+i]=idBytes[8*i+k];
    ids[start+i]=id[i];far[start+i]=Math.hypot(v[7*i],v[7*i+1],v[7*i+2])
   }
  }
  const stride=n/8;
  for(const c of [0,1,2,3,4,5,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28])for(let b=0;b<8;b++)for(let k=0;k<stride;k++){
   let x=0;for(let i=0;i<8;i++)x=x<<1|cols[c*n+8*k+i]>>(7-b)&1;
   if(x!==raw[off+c*n+b*stride+k])assert.fail(file+' column '+c+' does not round-trip')
  }
  if(!start)Object.assign(page0,{v:v.slice(),at:new Map(Array.from(id,(x,i)=>[x,i]))});
  start+=n
 }
 assert.equal(start,N);
 const cell=i=>Number(ids[i]>>55n);
 assert.equal(sha(new Uint8Array(ids.slice().sort().buffer)),IDS,'the 1M source IDs changed');
 const pinned=new Set(Object.keys(names).map(Number));
 let linked=0;for(const h of hosts)if(h.gi<N){assert.equal(String(ids[h.gi]),h.id,h.name);pinned.add(h.gi);linked++}
 assert.equal(linked,1242);
 const named=Object.keys(names).map(Number).filter(i=>i<N).sort((a,b)=>a-b);
 assert.equal(sha(named.map(i=>ids[i]).join()),NAMED,'a named star lost its row');
 // p1000, the first untouched page, starts where the 1M ends: no source twice, no hollow shell between them.
 const all=JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1]),next=all[4].parts[0];
 await self.onmessage({data:[new Uint8Array(fs.readFileSync(path.join(dist,next.path.split('?')[0]))).buffer,next.n,N]});
 assert.ok(out,'decode p1000');
 const g1=new Uint32Array(out,0,4)[2],o1=16+32*g1,v1=new Float32Array(out,o1,7*next.n),one=new Set(ids);
 for(const x of new BigUint64Array(out,o1+28*next.n,next.n))if(one.has(x))assert.fail('source '+x+' is packed twice');
 let inner=Infinity;for(let i=0;i<next.n;i++)inner=Math.min(inner,Math.hypot(v1[7*i],v1[7*i+1],v1[7*i+2]));
 let edge=0;for(let i=0;i<N;i++)edge=Math.max(edge,far[i]);
 assert.ok(Math.abs(edge-inner)<.1,'1M ends at '+edge+' pc, p1000 starts at '+inner);
 for(const t of tiers){
  const {n}=t,c=new Uint32Array(CELLS),reach=new Float32Array(CELLS);
  let radius=0,farthest=0,outside=0;
  for(let i=0;i<n;i++){
   c[cell(i)]++;farthest=Math.max(farthest,far[i]);
   if(!pinned.has(i)){radius=Math.max(radius,far[i]);reach[cell(i)]=Math.max(reach[cell(i)],far[i])}
  }
  const share=Math.min(...c)*CELLS/n;
  assert.ok(share>=FLOOR,n+' sample: emptiest cell '+c.indexOf(Math.min(...c))+' holds '+share.toFixed(2)+' of the mean');
  // Every direction goes out to the same distance, and the number the app states is that distance.
  assert.ok(Math.min(...reach)>radius*.97,n+' sample: a direction stops at '+Math.min(...reach)+' of '+radius+' pc');
  assert.ok(Math.abs(radius*LY-t.radius)<1,n+' sample: app.js says '+t.radius+' ly, the sphere is '+(radius*LY).toFixed(1));
  assert.ok(farthest*LY<=(t.reach||t.radius)+.5,n+' sample: a star at '+(farthest*LY).toFixed(1)+' ly, beyond reach');
  if(n<N){
   // A sphere: nothing that close waits in a later page. Hosts and named stars stay on their own row.
   for(let i=n;i<N;i++)if(!pinned.has(i)&&far[i]<radius-SLACK)assert.fail(n+' sample: star '+ids[i]+' at '+far[i]+' pc is left out');
   for(let i=0;i<n;i++)if(far[i]>radius+SLACK){outside++;if(!pinned.has(i))assert.fail('row '+i+' lies outside the sphere')}
   assert.ok(outside<n/1000,outside+' hosts and named stars outside the '+n+' sphere')
  }
  console.log(n,'stars:',(radius*LY).toFixed(1),'ly sphere,',outside,'hosts or named stars beyond; emptiest of',CELLS,
   'cells holds',share.toFixed(2),'of the mean, fullest',(Math.max(...c)*CELLS/n).toFixed(2))
 }
 // The starter shown while the first page loads: real rows of that page, no empty part of the sky.
 const b=Buffer.from(app.match(/const raw=atob\('([^']+)'/)[1],'base64'),seen=new Uint32Array(CELLS);
 for(let i=0;i<4096;i++){
  const id=b.readBigUInt64LE(48+28*4096+8*i),k=page0.at.get(id);assert.ok(k!=null,'starter star '+id);seen[Number(id>>55n)]++;
  for(let a=0;a<3;a++)assert.ok(Math.abs(b.readFloatLE(48+28*i+4*a)-page0.v[7*k+a])<.01)
 }
 assert.ok(seen.every(n=>n>0),'starter leaves a cell empty');
 console.log(linked,'hosts and',named.length,'named stars keep their rows; 1M source IDs as packed; SAMPLE_OK')
})().catch(e=>{console.error(e);process.exit(1)});
