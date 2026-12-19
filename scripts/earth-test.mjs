import {readFileSync} from 'node:fs'
import {runInNewContext,Script} from 'node:vm'
import assert from 'node:assert/strict'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
new Script(read('earth.js').toString())
const {observer,mul,inv,compose,altaz,camera}=runInNewContext(read('sky-math.js')+';Horizon')
const approx=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)
const ref=Date.UTC(2000,0,1,12)
const h=observer(ref,40,0)
approx(h.sidereal,280.46061837)
approx(observer(ref,40,-80).sidereal,h.sidereal-80)
approx(altaz(mul(h.eq,[0,0,1]))[1],40)
const columbus=hour=>observer(Date.UTC(2026,5,21,hour),39.9612,-82.9988)
approx(altaz(columbus(17).sun)[1],73,2)
assert.ok(altaz(columbus(5).sun)[1]<-25)
approx(altaz(observer(Date.UTC(2026,2,20,12),0,0).sun)[1],88,1)
for(const m of [columbus(5).eq,columbus(17).local,camera(185,45,720,480,80).rot]){
 compose(m,inv(m)).forEach((v,i)=>approx(v,Number(i%4===0)))
}
approx(mul(camera(90,0,720,480,80).rot,[1,0,0])[2],1)
const data=Buffer.concat([read('hyg-0.bin'),read('hyg-1.bin')])
assert.equal(data.length,25570*36)
assert.equal(JSON.parse(read('hyg.json')).names[0],'Sirius')
assert.equal(data.readUInt32LE(32),32349)
for(let j=0;j<data.length;j+=36){
 for(let i=0;i<32;i+=4)assert.ok(Number.isFinite(data.readFloatLE(j+i)))
 assert.ok(data.readFloatLE(j+24)<7.5)
}
console.log('Verified Earth horizon, sidereal rotation, solar altitude, camera and 25,570 bright stars')
