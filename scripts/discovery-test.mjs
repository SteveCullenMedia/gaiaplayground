import {readFileSync} from 'node:fs'
import {runInNewContext,Script} from 'node:vm'
import assert from 'node:assert/strict'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
new Script(read('discovery.js'))
const P=runInNewContext(read('population.js')+';Population')
const index=JSON.parse(read('discovery.json'))
assert.equal(index.length,11)
for(const [i,r] of index.entries()){
 assert.equal(r.n,r.counts[0]);assert.equal(r.hist.length,6400)
 const n=r.hist.reduce((n,v)=>n+v,0);assert.ok(n>.90*r.n&&n<=r.n)
 r.counts.forEach((n,j)=>{
  assert.ok(n>=0&&n<=r.n);if(i)assert.ok(n>=index[i-1].counts[j])
  assert.ok(r.targets[j].every(k=>k>=0&&k<r.n))
 })
}
assert.equal(P.accept(8,1500,5,0,0,0,0,[1400,1600,4,6]),true)
assert.ok(P.accept(2,0,11));assert.ok(!P.accept(2,2000,11))
assert.ok(P.accept(5,0,0,1,22500));assert.ok(!P.accept(5,0,0,1,1000))
assert.ok(P.accept(6,0,0,0,16,.9,1));assert.ok(!P.accept(6,0,0,0,16,2,1))
console.log('Verified discovery layer coverage and selection rules.')
