import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const req=createRequire(import.meta.url),r='../dist/explorer/research/',load=t=>req(r+t)
const read=f=>readFileSync(new URL(r+f,import.meta.url),'utf8')
const A=load('astrometry.js'),Lab=load('science.js'),F=load('fits.js'),TransitTools=load('transits.js')
const context={Math,Lab,TransitTools,TextEncoder},W=runInNewContext(read('workbench.js')+';Workbench',context)
const V=runInNewContext(read('camera.js')+';VirtualScope',context)
const p=Lab.target(load('targets.json').records.find(r=>r[0]==='HD 189733 b'))
const s={scope:'Seestar S50',width:.73,height:1.29,sec:20,ap:50,cut:25,pad:45,noise:1.5,lat:40,lon:-83,zone:'America/New_York'}
const e=Lab.event(p,2621,s)
assert.equal(W.forecast({...e,ok:false},s).power,null)
assert.ok(W.forecast({...e,ok:true},s).power>.9)
const fields=[load('field-index.json'),new Uint8Array(readFileSync(new URL(r+'fields.bin',import.meta.url))).buffer]
const stars=W.field(fields,p.host)
assert.ok(stars.length>30)
const camera=V.session(e,s,2,'clear',1,{rotation:8,angle:34,tracking:0,stars})
for(const index of [0,camera.count-1]){
 const f=F.read(camera.exposure(index))
 assert.ok(f.h.SIMULATE)
 const angle=(34-(index?4:-4))*Math.PI/180,scale=Math.min(240/s.width,176/s.height)
 const pairs=stars.slice(0,12).map(a=>[119+scale*(a.x*Math.cos(angle)-a.y*Math.sin(angle)),87-scale*(a.y*Math.cos(angle)+a.x*Math.sin(angle)),a.x,a.y])
 const sol=A.solve(pairs,p)
 assert.ok(sol.rms<1e-6)
 for(const [x,y] of pairs){
  const [ra,dec]=F.world(sol.h,x,y),[a,d]=F.world(f.h,x,y)
  assert.ok(Math.hypot(ra-a,dec-d)<1e-7)
 }
 assert.throws(()=>A.solve(pairs.slice(0,3),p))
 pairs[5][1]+=50;assert.throws(()=>A.solve(pairs,p))
}
const vel=A.angular([{ra:.001,dec:0,ms:36e5},{ra:359.999,dec:0,ms:0}])
assert.ok(Math.abs(vel.east-7.2)<1e-6)
const rows=Array.from({length:362},(_,i)=>({x:i*2,y:1+.13*Math.sin(i*2*Math.PI/75),ref:1}))
assert.ok(Math.abs(A.period(rows)-2.5)<.02)
const visits=load('windows-1.json')[p.name],groups=new Map(visits.map(t=>[t.cycle,t.rows.map(([x,y])=>({x,y,ref:1}))]))
const series=W.stack(groups,e)
assert.equal(series.timing.length,11)
assert.ok(series.curve.some(([x,y,n])=>Math.abs(x)<10&&n>5&&y<98))
console.log('Gaia plate fit, rotated FITS, RA wrap, variable period, planning and multi-night TESS tests passed')
