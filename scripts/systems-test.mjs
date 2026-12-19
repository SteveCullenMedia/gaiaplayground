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
