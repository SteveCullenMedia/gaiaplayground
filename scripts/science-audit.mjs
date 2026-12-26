// Scientific regression checks for the shipped catalog snapshot. No network,
// test-only data replacement, browser or large secondary sample required.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
const file=name=>readFileSync(new URL('../dist/'+name,import.meta.url))
const read=name=>file(name).toString()
const data=name=>JSON.parse(read(name))
const binary=name=>{
 const b=file(name)
 return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
}
const near=(a,b,tol,msg='')=>assert.ok(Math.abs(a-b)<=tol,msg+' '+a+' ≠ '+b+' ± '+tol)
const rad=Math.PI/180,ly=3.26156
const norm=p=>Math.hypot(...p),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const add=(a,b,t)=>a.map((x,i)=>x+t*b[i])
const sub=(a,b)=>add(a,b,-1)
const H=runInNewContext(read('sky-math.js')+';Horizon')
const app=read('app.js')
// Run production visibility and star decoding with only UI side effects stubbed.
const buttons={},noop=()=>{}
const runtime={
 get:async name=>name.endsWith('.json')?data(name):binary(name),
 $:name=>buttons[name]??={}, put:(key,s)=>buttons[key]={textContent:s},
 fill:noop,on:noop,hostsAlone:()=>false,fmtN:String,setTimeout:fn=>fn(),
 Blob,Response,DecompressionStream,self:{},dot,add,rad,live:[],hrBox:[],
 year:0,previewStars:false,starCount:150000,cinema:null,anim:null,center:null,picked:null,mode:1,
 moving:false,population:0,starMode:0,dirty:false
}
const {vis,page}=await runInNewContext([
 read('decode.js'),app.match(/const skyMatrix=.*;/)[0],
 app.slice(app.indexOf('function makePage('),app.indexOf('function uploadPage(')),
 app.slice(app.indexOf('const visibility='),app.lastIndexOf('requestAnimationFrame(frame);init();')),
 `(async()=>{
   const p=makePage(await unpackLocal(await get('local6/p0000.bin'),starCount,0),starCount,0)
   live.push(p);await visibility.loadBright()
   visibility.restore({enabled:true,band:'V',limit:6,origin:null});visibility.begin()
   return {vis:visibility,page:p}
 })()`
].join('\n'),runtime)
const bytes=Buffer.concat([file('hyg-0.bin'),file('hyg-1.bin')])
const row=i=>Array.from({length:3},(_,k)=>bytes.readFloatLE(36*i+4*k))
const ids=new Map(vis.bright.map(o=>[o.h,o]))
assert.equal(ids.size,24724)
const site=H.observer(Date.UTC(2026,11,20,3),39.9612,-82.9988)
const atDate=(h,t)=>add(h.p,h.v,t-17.5)
for(let i=0;i<bytes.length/36;i++){
 const p=row(i),v=Array.from({length:3},(_,k)=>bytes.readFloatLE(36*i+12+4*k)),d=norm(p)
 const h=ids.get(i)
 assert.equal(!!h,d>0&&d<99990)
 if(!h)continue
 // Independent frame paths, including the J2000 vs J2017.5 epoch difference.
 near(norm(atDate(h,0))/d,1,2e-10)
 const a=H.mul(site.eq,add(p,v,site.years)),b=H.mul(site.local,atDate(h,site.years))
 near(norm(sub(a,b))/d,0,4e-10,'Earth vs Space row '+i)
}
// Snapshot checks only. HYG distances can differ from other publications.
for(const [name,hip,ra,dec,d,V] of [
 ['Alnitak',26727,85.18970,-1.94257,736.24,1.74],
 ['Alnilam',26311,84.05339,-1.20192,1976.70,1.69],
 ['Mintaka',25930,83.00167,-.29909,692.48,2.25],
 ['Sirius',32349,101.28717,-16.71613,8.60,-1.44],
 ['Vega',91262,279.23474,38.78369,25.04,.03],
 ['Polaris',11767,37.95452,89.26411,432.57,1.97]
]){
 const h=vis.bright.find(x=>x.name===name),[x,y,z]=row(h.h)
 assert.equal(bytes.readUInt32LE(36*h.h+32),hip)
 near((Math.atan2(y,x)/rad+360)%360,ra,1e-5,name)
 near(Math.atan2(z,Math.hypot(x,y))/rad,dec,1e-5,name)
 near(Math.sqrt(h.d2)*ly,d,.01,name)
 near(h.mag,V,1e-5,name)
}
console.log('Earth/Space agreement for',ids.size,'HYG distances and motions,',bytes.length/36-ids.size,'unknown distances omitted')

// Cross-check the 3D grid merge with an independent sweep in direction cosine z.
const points=[]
for(let i=0;i<page.n;i++){
 if(page.s[14*i+10]>=9000)continue
 const xyz=Array.from(page.v.subarray(7*i,7*i+3)),d=norm(xyz)
 points.push({i,d,u:xyz.map(x=>x/d)})
}
points.sort((a,b)=>a.u[2]-b.u[2])
const angular=20*rad/3600,cos=Math.cos(angular),matched=new Set()
let lo=0,matches=0
const ordered=vis.bright.map(h=>{
 const d=norm(h.p)
 return {h,d,u:h.p.map(x=>x/d)}
}).sort((a,b)=>a.u[2]-b.u[2])
for(const {h,d,u} of ordered){
 while(points[lo]?.u[2]<u[2]-angular)lo++
 let chosen=null,best=cos
 for(let j=lo;j<points.length&&points[j].u[2]<=u[2]+angular;j++){
  const p=points[j],score=dot(p.u,u)
  if(score>best&&Math.abs(p.d/d-1)<.2){chosen=p.i;best=score}
 }
 assert.equal(h.match,chosen,'HYG overlap on row '+h.h)
 if(chosen!=null){matches++;matched.add(chosen)}
}
// 3943 as first published, 4253 after task 046, 4506 with task 058: the first page now holds every qualifying DR4 star
// inside 299 ly, bright ones the first download had missed among them.
assert.equal(matches,4506)
assert.deepEqual(new Set(vis.extras.map(h=>h.h)),new Set(vis.bright.filter(h=>h.match==null).map(h=>h.h)))
console.log('150K sample overlap:',matches,'HYG rows for',matched.size,'distinct Gaia sources,',vis.extras.length,'additional records')

// Validate effects of actual observer changes and motion against distance ratios.
const sirius=vis.bright.find(h=>h.name==='Sirius')
for(const year of [-10000,0,10000]){
 runtime.year=year
 vis.restore({enabled:true,band:'G',limit:6,origin:sirius});vis.begin()
 const eye=add(sirius.p,sirius.v,year)
 near(vis.solar(),4.67+5*Math.log10(norm(eye)/10),1e-10)
 for(let i=0;i<page.n;i+=179){
  const xyz=Array.from(page.v.subarray(7*i,7*i+3)),s=page.s.subarray(14*i,14*i+14)
  const velocity=[s[6],s[7],s[8]].map(x=>x*s[13]*.01*1.022712e-6)
  const target=add(xyz,velocity,year)
  near(vis.measure(page.s,page.v,i),s[10]*.001+5*Math.log10(norm(sub(target,eye))/norm(xyz)),1e-10)
 }
}
runtime.year=0
vis.restore({enabled:true,band:'V',limit:6,origin:sirius});vis.begin()
near(vis.solar(),4.83+5*Math.log10(norm(sirius.p)/10),1e-10)
assert.equal(vis.visual(3,-.5),Infinity);assert.equal(vis.visual(3,5),Infinity)
near(vis.visual(5,1),5.21414,1e-8)
console.log('Magnitude shifts from Sirius checked at three epochs and in both solar bands')

// Independent, bracketed solution of Kepler's equation. The product uses
// Newton iteration, so this also catches finite but unconverged solutions.
const {O,P,S}=runInNewContext(['orbits.js','explorer/orbit-correction.js','sightlines.js','geometry.js','sight.js','photometry.js'].map(read).join('\n')+';({O:Orbits,P:Photometry,S:Sight})')
const tau=2*Math.PI
function expected(p,phase){
 const M=((p.phase+tau*phase)%tau+tau)%tau
 let a=0,b=tau
 for(let i=0;i<54;i++){
  const m=(a+b)/2
  if(m-p.ecc*Math.sin(m)<M)a=m
  else b=m
 }
 const x=p.a*(Math.cos(a)-p.ecc),y=p.a*Math.sqrt(1-p.ecc**2)*Math.sin(a)
 const c=Math.cos(p.angle),s=Math.sin(p.angle)
 return [c*x-s*y,s*x+c*y]
}
const hosts=data('hosts7.json'),planets=data('planets.json')
let n=0,eccentric=0,derived=0,transits=0,hostIDs=0,hostDifference=0
for(const h of hosts){
 // Archive distances (h.d) and kinematic Gaia locations are distinct inputs.
 const fraction=Math.abs(norm(h.p)*ly/h.d-1)
 if(h.v){
  hostDifference=Math.max(hostDifference,fraction)
  if(h.gi<page.n){
   assert.equal(page.ids[h.gi].toString(),String(h.id),h.name)
   const point=Array.from(page.v.subarray(7*h.gi,7*h.gi+3))
   near(norm(sub(point,h.p))*ly,0,.10,h.name)
   hostIDs++
  }
 }else near(fraction,0,1e-4,h.name)
 const system=O.system(h,planets)
 for(const p of system.plotted){
  if(!(p.period>0))continue
  n++
  if(p.derived||p.periodDerived){
   const mass=p.ms||system.star.ms
   near(p.a**3/((p.period/365.25)**2*mass),1,1e-10,p.name)
   derived++
  }
  const high=p.ecc>=.8
  if(high)eccentric++
  for(const f of high?Array.from({length:1001},(_,i)=>-i/1000):[-1.7,-.47,0,.25,1.09]){
   const diff=norm(sub(O.position(p,f*p.period),expected(p,f)))/p.a
   near(diff,0,1e-9,p.name+' at phase '+f)
  }
  const g=P.configure(S.geometry(system.star,p))
  if(!g.valid||!g.through||!g.k)continue
  const mid=P.at(g,0,true)
  near(Math.hypot(mid.x,mid.y),g.b,1e-6,p.name)
  assert.ok(mid.front)
  assert.ok(g.contacts[0]<0&&g.contacts[4]>0,p.name)
  // Check both ingress and egress at the external tangent condition.
  for(const t of [g.contacts[0],g.contacts[4]]){
   const q=P.at(g,t,true)
   near(Math.hypot(q.x,q.y),1+g.k,1e-5,p.name)
  }
  if(p.name==='WASP-12 b'){
   near(g.duration*24,3.001,.001)
   near(g.k,.117,1e-6)
   near(P.forceModel({...g,u:0},0,true),.117**2,1e-6)
  }
  transits++
 }
}
assert.equal(n,4504);assert.equal(eccentric,27)
assert.ok(hostIDs>0&&transits>3000)
console.log(hostIDs,'host IDs and coordinates confirmed in 150K, maximum archive/kinematic distance difference', (100*hostDifference).toFixed(2)+'%')
console.log(n,'timed orbits,',derived,'derived values,',eccentric,'high-eccentricity reverse sweeps,',transits,'transit contact pairs')
