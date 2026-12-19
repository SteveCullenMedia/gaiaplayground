// Replay real bounding groups to measure the scheduling cost of larger sets.
// There are no fabricated sources in the application. No GPU work is timed here.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const read=n=>readFileSync(new URL('../dist/'+n,import.meta.url))
const app=read('app.js').toString()
const bounds=[]
for(const file of ['p10000','p12500','p15000','p20000','p25000']){
 const data=gunzipSync(read('stars13/'+file+'.bin'))
 const n=data.readUInt32LE(4),count=data.readUInt32LE(8)
 const box=new Float32Array(data.buffer,data.byteOffset+16,count*8).slice()
 assert.equal(n,250000)
 bounds.push({n,box})
}
const W=1366,H=934
const code=app.slice(app.indexOf('function visibleGroups('),app.indexOf('// A shared index prefix'))
const schedule=vm.runInNewContext(code+';visibleGroups',{W,H,year:0,Math})
for(const count of [30e6,50e6,100e6]){
 const frames=[],submitted=[]
 for(let i=0;i<125;i++){
  const a=2*i*Math.PI/125,cs=Math.cos(a),sn=Math.sin(a)
  const f=[sn,0,cs],r=[cs,0,-sn],u=[0,1,0],eye=[-sn*200,0,-cs*200]
  let n=0
  const start=performance.now()
  for(let p=0;p<count/250000;p++)schedule(bounds[p%bounds.length],f,r,u,eye,H*.92,1,(_,s)=>n+=s)
  const ms=performance.now()-start
  if(i>=5){frames.push(ms);submitted.push(n)}
 }
 frames.sort((x,y)=>x-y)
 assert.ok(submitted.every(x=>x>0&&x<=count))
 console.log((count/1e6)+'M equivalent, bounds only · p50 '+frames[60].toFixed(2)+' ms, p95 '+frames[114].toFixed(2)+' ms · '+(36*count+56e6)/1e6+' MB estimated buffers')
}
