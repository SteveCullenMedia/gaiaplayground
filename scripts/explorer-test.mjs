import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {Script,runInNewContext} from 'node:vm'
const A=createRequire(import.meta.url)('../dist/explorer/astro.js')
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url),'utf8')
const html=read('explorer/index.html')
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length)
for(const [,src] of html.matchAll(/<script src="([^"?]+)/g))new Script(read(src),{filename:src})
const H=runInNewContext(read('sky-math.js')+';Horizon')
const site=new A.Observer(39.9612,-82.9988,0)
for (const year of [1901,2000,2026,2098])for(const month of [0,3,6,9]) {
 const date=new Date(Date.UTC(year,month,18,18))
 const h=H.observer(+date,site.latitude,site.longitude)
 for (const body of ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune']){
  const eq=A.Equator(body,date,site,true,true),hor=A.Horizon(date,site,eq.ra,eq.dec)
  assert.ok(Math.abs(hor.altitude)<=90)
  if(body==='Sun')assert.ok(Math.abs(hor.altitude-H.altaz(h.sun)[1])<.1)
  else {const lit=A.Illumination(body,date).phase_fraction;assert.ok(lit>=0&&lit<=1)}
 }
}
console.log('Solar model and apparent horizon coordinates passed for 16 dates.')
// Simulate a complete download, then an interrupted replacement and an offline reload.
const stores=new Map(),listeners={}
let failed=''
const storage={
 open:async name=>{
  if(!stores.has(name)){
   const m=new Map()
   stores.set(name,{put:async(k,v)=>m.set(k,v),match:async k=>m.get(k)})
  }
  return stores.get(name)
 },
 keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)
}
const source=read('explorer/sw.js')
const base='https://example.org'
let hang=false
const files=runInNewContext(source+';resources',{self:{addEventListener:(k,f)=>listeners[k]=f},caches:storage,Response,URL,location:{origin:base},AbortController,setTimeout,clearTimeout,
 fetch:async path=>{
  if(hang&&typeof path!=='string')return new Promise(()=>{})
  if(typeof path!=='string'||path===failed)throw Error('Offline')
  const key=path.endsWith('/')?path+'index.html':path
  const bytes=readFileSync(new URL('../dist'+key,import.meta.url))
  assert.ok(bytes.length>0)
  return {ok:true,headers:{get:()=>null},bytes}
 }})
for(const [,src] of html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"?]+)/g))assert.ok(files.includes('/'+src),src)
async function download(){
 let job,reply
 listeners.message({data:'download',ports:[{postMessage:v=>reply=v}],waitUntil:p=>job=p})
 await job;return reply.ok
}
assert.equal(await download(),true)
failed='/hosts7.json'
assert.equal(await download(),false)
assert.equal(stores.size,1)
for(const path of files){
 let pending
 listeners.fetch({request:{url:base+path+'?v=t',method:'GET'},respondWith:p=>pending=p})
 const answer=await pending
 assert.ok(answer.bytes.length>0,path)
}
// A network that never answers falls back to the offline pack after the worker's timeout instead of hanging.
hang=true
{
 let pending;const t0=Date.now()
 listeners.fetch({request:{url:base+'/app.js?v=t',method:'GET',mode:'no-cors'},respondWith:p=>pending=p})
 const answer=await pending,waited=Date.now()-t0
 assert.ok(answer.bytes.length>0&&waited>=3000&&waited<6000,'slow network fallback after '+waited+' ms')
}
hang=false
console.log('Offline reload passed for '+files.length+' assets after a failed update; a stalled network falls back to the pack.')

