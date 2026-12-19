import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
const req=createRequire(import.meta.url),base='../dist/explorer/research/',load=t=>req(base+t)
const text=t=>readFileSync(new URL(base+t,import.meta.url),'utf8')
const F=load('fits.js'),L=load('science.js'),V=load('camera.js'),stars=load('field-index.json')
const catalog=load('targets.json').records.map(L.target),bin=readFileSync(new URL(base+'fields.bin',import.meta.url))
const html=text('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size)
new Script(text('research.js'))
const s={ap:50,sec:20,scope:'Seestar S50',lat:39.96,lon:-83,zone:'America/New_York',cut:25,pad:45,noise:1.5}
const mid=Date.UTC(2026,11,20,4)
assert.equal(L.noon('2026-12-19',s.zone),Date.UTC(2026,11,19,17))
assert.equal(L.noon('2026-06-19',s.zone),Date.UTC(2026,5,19,16))
assert.equal(new Set(catalog.map(p=>p.name)).size,catalog.length)
for(const p of catalog){
 const j=L.bjd(mid,p,s)
 assert.ok(Math.abs(mid-L.utc(j,p,s))<=1)
 const e=L.event(p,Math.round((j-p.epoch)/p.period),s)
 const [offset,len]=stars[p.host]
 assert.ok(len>0&&len%6===0&&offset+len<=bin.length)
 const cam=V.session(e,s,2,'cloud'),f=F.read(cam.exposure(0))
 assert.ok(f.h.SIMULATE&&Number.isFinite(f.mid))
 assert.equal(f.h.OBJECT,p.name)
 for(const a of cam.marks)assert.ok(F.measure(f,a,6).flux>0)
}
const p=catalog.find(a=>a.name==='HD 189733 b')
assert.ok(p.depth>2&&p.depth<3)
const e=L.event(p,3100,s),cam=V.session(e,s,2,'cloud')
const sample=[]
for(let i=0;i<cam.count;i++){
 const f=F.read(cam.exposure(i))
 const [y,ref,check]=cam.marks.map(a=>F.measure(f,a,6).flux)
 sample.push({x:(f.mid-e.mid)/60000,y,ref,check})
}
const d=L.reduce(sample,e,true)
assert.ok(Math.abs(d.dip-p.depth)<1)
assert.ok(d.rms<L.reduce(sample,e,false).rms)
assert.ok(!L.reduce(sample.slice(0,8),e,true).enough)
assert.ok((await V.archive(cam,4).arrayBuffer()).byteLength>4*84000)
assert.throws(()=>F.read(new ArrayBuffer(100)))
assert.throws(()=>L.csv('minutes,flux\n1,Infinity\n2,0',e,s))
assert.equal(L.csv('utc,flux\n'+new Date(e.mid).toISOString()+',1\n'+new Date(e.mid+60000).toISOString()+',2',e,s)[1].x,1)
assert.equal(L.csv('bjd_tdb,flux\n'+e.j+',1\n'+(e.j+.001)+',2',e,s)[0].x,0)
const h={CTYPE1:'RA---TAN',CTYPE2:'DEC--TAN',CRPIX1:12,CRPIX2:15,CRVAL1:34,CRVAL2:17,CDELT1:-.02,CDELT2:.02}
assert.ok(Math.abs(F.world(h,11,14)[1]-17)<1e-8)
assert.equal(F.world({...h,CTYPE1:'RA---TAN-SIP'},11,14),null)
const week=L.plan(catalog,s,mid,mid+7*L.day)
assert.ok(week.length>0&&week.every(e=>e.alt>=25&&e.sun<=-12&&e.start<e.mid&&e.end>e.mid))
console.log(catalog.length+' transit predictions, '+Object.keys(stars).length+' finder fields, camera FITS, photometry, WCS and time tests passed')

const T=load('transits.js'),tics=load('tess.json'),windows={...load('windows-0.json'),...load('windows-1.json')}
assert.equal(Object.keys(tics).length,366)
let visits=0,samples=0
for(const [name,rows] of Object.entries(windows)){
 const info=tics[name],p=catalog.find(v=>v.name===name)
 assert.ok(info.key.includes(info.tic.padStart(16,'0'))&&p)
 assert.deepEqual(rows.map(v=>v.cycle),info.cycles)
 for(const {cycle,rows:a} of rows){
  samples+=a.length;visits++
  assert.ok(a.every(([x,y],i)=>y>0&&Number.isFinite(x+y)&&(!i||x>a[i-1][0]&&x-a[i-1][0]<=6.101)))
  const fit=T.fit(a.map(([x,y])=>({x,y})),p.hours*30)
  assert.ok(fit.ok?Number.isFinite(fit.depth+fit.sigma):fit.why)
  if(name==='HD 189733 b'&&cycle===2621){
   assert.ok(Math.abs(fit.depth-2.364)<.01)
   assert.ok(!fit.usable&&fit.cautions.includes('Correlated residuals'))
  }
 }
}
assert.equal(visits,308);assert.equal(samples,44456)
const exact=Array.from({length:201},(_,i)=>({x:i-100,y:L.curve(i-104,60,2.4)+.001*i}))
const result=T.fit(exact,60)
assert.ok(result.usable&&result.offset===4&&Math.abs(result.depth-2.4)<.001&&result.duration===120)
assert.ok(!T.fit(exact.slice(0,121),60).ok)
assert.ok(!T.fit(exact.filter(r=>Math.abs(r.x)>20),60).ok)
assert.ok(!T.fit(exact.map(r=>({...r,y:100})),60).ok)
assert.throws(()=>T.tess(new ArrayBuffer(1024),'1',catalog[0]))
console.log('Verified '+visits+' TESS visits, synthetic recovery, fit warnings and coverage checks.')
