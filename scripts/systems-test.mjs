import {readFileSync} from 'node:fs'
import {runInNewContext,Script} from 'node:vm'
import assert from 'node:assert/strict'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
new Script(read('observatory.js'))
const O=runInNewContext(read('orbits.js')+';Orbits'),data=JSON.parse(read('planets.json')),hosts=JSON.parse(read('hosts7.json'))
let count=0,n=0,complete=0
for(const h of hosts){
 const s=O.system(h,data)
 assert.ok(Number.isFinite(s.extent)&&s.extent>0)
 for(const p of s.planets){
  count++;assert.ok(p.method)
  if(!p.a)continue
  n++;if(p.period)complete++
  const [x,y]=O.position(p,0),[u,v]=O.position(p,p.period||100)
  assert.ok(Math.hypot(x-u,y-v)<1e-7*p.a)
  for(const t of [0,1,1e4,1e6]){
   const r=Math.hypot(...O.position(p,t))/p.a
   assert.ok(r>=1-p.ecc-1e-9&&r<=1+p.ecc+1e-9)
  }
 }
}
assert.equal(count,4520);assert.equal(n,4510);assert.equal(complete,4504)
const tr=O.system(hosts.find(h=>h.name==='TRAPPIST-1'),data)
assert.equal(tr.plotted.length,7)
assert.equal(tr.planets[0].period,1.510826)
assert.equal(tr.planets[0].radius/O.earth,1.116)
console.log('Verified',count,'planet records,',n,'orbit sizes and',complete,'timed orbits.')

const S=runInNewContext(read('sightlines.js')+'\n'+read('sight.js')+';Sight',{Orbits:O})
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b)
near(S.overlap(.1,0),.01)
near(S.overlap(.1,1.1),0)
assert.ok(S.overlap(.1,1)>.004&&S.overlap(.1,1)<.005)
let available=0,crossings=0,hypotheses=0
for(const h of hosts){
 const {star,planets}=O.system(h,data)
 for(const p of planets){
  const g=S.geometry(star,p)
  const fluxLoss=(t,wide=true)=>S.loss(g,S.at(g,t,wide))
  if(p.name==='Proxima Cen b'){
   assert.ok(!g.valid)
   assert.ok(S.geometry(star,p,false,true).through)
  }
  if(!g.valid||!g.k){assert.equal(fluxLoss(0),null);continue}
  available++
  const peak=fluxLoss(0)
  assert.ok(peak>=0&&peak<=1)
  near(fluxLoss(g.period/2),0)
  if(!g.through){near(peak,0);continue}
  crossings++
  assert.ok(peak>0)
  near(fluxLoss(.45*g.duration,false),fluxLoss(-.45*g.duration,false))
  if(g.a>1+g.k)near(fluxLoss(.5*g.duration,false),0,1e-6)
  if(p.name==='WASP-12 b'){
   near(g.b,.424);near(g.k,.117);near(peak,.013689)
   near(g.duration*24,3.001,1e-3)
   // Each stroke stays on its own side of the line of nodes.
   for(const front of [true,false]){
    let lines=0
    const point=(x,y)=>{assert.ok(front?y>=-1e-8:y<=1e-8);lines++}
    S.path({lineTo:point,moveTo:point,beginPath(){},stroke(){}},p,([x,y])=>[x,y,3+y],3,front,true)
    assert.ok(lines>=119)
   }
  }
  if(S.ringFor(p)){
   hypotheses++
   const r=S.geometry(star,p,true)
   const loss=S.loss(r,S.at(r,0,true))
   assert.ok(loss>r.k**2&&loss<=(r.k*r.study.outer)**2)
   near(S.loss(r,S.at(r,r.period/2,true)),0)
   if(p.name==='HIP 41378 f')near(loss,.00419,.00002)
  }
 }
}
assert.equal(hypotheses,3)
console.log(available,'modeled light curves,',crossings,'crossings and',hypotheses,'ring scenarios checked.')

const F=runInNewContext(['sightlines.js','geometry.js','sight.js','photometry.js'].map(read).join('\n')+';Photometry',{Orbits:O})
let eccentric=0,pairs=0
for(const h of hosts){
 const sys=O.system(h,data),group=sys.planets.map(p=>F.configure(S.geometry(sys.star,p)))
 for(const g of group){
  if(!g.valid||!g.k)continue
  if(g.e)eccentric++
  const mid=F.at(g,0,true),end=F.at(g,g.period,true)
  near(mid.x,0,1e-5);near(mid.y,-g.b,1e-5);near(end.x,0,1e-5)
  const depth=F.forceModel(g,0,true)
  assert.ok(depth>=0&&depth<=1)
  if(!g.through)continue
  assert.ok(g.contacts[0]<0&&g.contacts[4]>0)
  g.pair=F.companions(g,group)
  if(g.pair){pairs++;assert.ok(F.forceModel(g,0,false)+1e-5>=depth)}
  if(g.p.name==='TRAPPIST-1 b')assert.ok(g.pair)
  if(g.p.name==='WASP-12 b'){
   assert.ok(g.e>0&&depth>.0137)
   g.ppm=100
   near(F.forceModel(g,F.eclipse(g),true),.0001)
  }
 }
}
console.log(eccentric,'eccentric projections and',pairs,'overlap examples')
