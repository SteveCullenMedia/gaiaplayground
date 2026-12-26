'use strict';
// Task 062: the packed direct-image data agrees with the app's catalog and with itself.
const assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),dir=path.join(dist,'explorer/direct-images');
const DirectImages=require(path.join(dist,'explorer/direct-images.js'));
const data=JSON.parse(fs.readFileSync(path.join(dir,'index.json'))),hosts=JSON.parse(fs.readFileSync(path.join(dist,'hosts7.json')));
assert.deepStrictEqual(Object.keys(data.systems).sort(),Object.keys(DirectImages.hosts).sort(),'HOSTS matches index.json');
for(const [host,s] of Object.entries(data.systems)){
 const h=hosts.find(x=>x.name===host);assert(h,host+' is in the catalog');
 assert.strictEqual(s.planets.map(p=>p.name).sort().join(''),DirectImages.hosts[host],host+' planet letters');
 for(const p of s.planets){
  assert(h.planets.includes(host+' '+p.name),host+' '+p.name+' is a catalog planet');
  assert((p.mas>0&&/^https:\/\/doi\.org\//.test(p.source)&&p.date)||(p.mas==null&&p.picture>0),host+' '+p.name+': measured with a source and date, or read from the picture');
 }
 assert(fs.statSync(path.join(dir,s.file)).size<200000,host+' image is small');
 assert(s.licence==='CC BY 4.0'&&s.credit&&s.page&&s.instrument&&s.epoch&&s.colour,host+' has licence, credit and labels');
 const bar=DirectImages.bar(s.scale)*s.scale;assert(bar>.08&&bar<=.35,host+' scale bar width '+bar.toFixed(2));
}
console.log('direct-images-test: ok,',Object.keys(data.systems).length,'systems')
