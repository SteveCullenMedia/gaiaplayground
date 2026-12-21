// Exercise the shipped Tours hook with real archive objects. Leave browser
// canvas colour management and GPU scaling outside these pixel checks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const document={createElement(){
 const canvas={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>canvas.pixels=image.data
 })};
 return canvas
}};
const source=['orbits.js','explorer/planet-physics.js','explorer/planet-art.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const T=Function('document','get','clamp',source+';return Tours')(document,async file=>JSON.parse(read(file)),(x,a,b)=>Math.min(b,Math.max(a,x)));
function image(p,phase=1,light=0,t=.19,temperature,r=110){
 return T.disk(p,r,t,false,phase,light,temperature).pixels.slice()
}
function mean(rgb,channel,side=()=>true){
 const n=Math.sqrt(rgb.length/4);
 let sum=0,count=0;
 for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
  if(!rgb[k+3]||!side((x+.5)*2/n-1,(y+.5)*2/n-1))continue;
  sum+=channel==null?rgb[k]+rgb[k+1]+rgb[k+2]:rgb[k+channel];count++
 }
 assert(count>0);return sum/count
}
(async()=>{
 await T.ready();
 const system=T.system('TRAPPIST-1'),rock=system.plotted[0],frozen=system.plotted.at(-1);
 const lava=T.system('55 Cnc').plotted.find(p=>p.name==='55 Cnc e');
 const blue=T.system('HD 189733').plotted[0],gas=T.system('GJ 436').plotted[0];
 const reference=JSON.stringify([system,gas,lava,blue]);
 assert(mean(image(blue),2)>2*mean(image(blue),0),'Blue reflected colour');
 assert(mean(image(frozen),2)>mean(image(frozen),0),'Cold palette');
 assert(mean(image(lava,-1),0)>mean(image(rock,-1),0)*3,'Enhanced thermal emission');
 assert(mean(image(lava,1),0)>mean(image(lava,1),2)*2,'Warm dayside');
 // The same terrain and camera receive light from different hosts. Only
 // the illumination changes. The cache includes the host and AU distance.
 const neutral={temp:5772,radius:.00465},dwarf={...neutral,temp:2566},hot={...neutral,temp:9500};
 const lit=(p,host,d,phase=0)=>T.disk(p,110,.09,false,phase,0,undefined,host,d).pixels.slice();
 const point=lit(rock,neutral,1),large=lit(rock,neutral,.016);
 const dusk=(x,y)=>x>.025&&x<.095&&Math.abs(y)<.5;
 const night=(x,y)=>x>.45&&x*x+y*y<.9;
 assert(mean(large,null,dusk)>mean(point,null,dusk)*4,'Wide nearby star illuminates beyond the point-light horizon');
 assert.equal(mean(large,null,night),mean(point,null,night),'No leakage into deep night');
 assert.deepEqual(point,lit(rock,neutral,1),'Seeking away from the star restores the terminator');
 assert.deepEqual(lit(rock,null,1),lit(rock,{},1),'Missing parameters leave neutral point-source lighting');
 assert.deepEqual(lit(rock,neutral,.002),lit(rock,{},1),'Invalid geometry cannot broaden the terminator');
 const warm=lit(rock,dwarf,1),cool=lit(rock,hot,1);
 assert(mean(warm,0)>mean(cool,0)&&mean(warm,2)<mean(cool,2),'Cool hosts shift reflected light towards red');
 assert.equal(mean(lit(lava,dwarf,1,-1),0,night),mean(lit(lava,hot,1,-1),0,night),'Host tint does not recolor thermal emission in darkness');
 for(const p of [rock,gas,frozen,blue]){
  const first=image(p,.42,.68,-.25);
  assert.notDeepEqual(first,image(p,.42,.68,.21),'Rotating sphere');
  assert.deepEqual(first,image(p,.42,.68,-.25),'Deterministic reverse seek');
  assert.equal(first[3],0,'Transparency outside sphere');
  for(const light of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const data=image(p,0,light);
   const side=(x,y)=>x*Math.cos(light)+y*Math.sin(light);
   assert(mean(data,null,(x,y)=>side(x,y)<-.23)>mean(data,null,(x,y)=>side(x,y)>.23)*5,'Dayside faces star')
  }
  assert(mean(image(p,1))>mean(image(p,-.85))*4,'Crescent dims');
  for(const size of [8,22,35,123])assert(mean(image(p,.6,0,0,undefined,size))>20,'All mesh resolutions')
 }
 const before=image(blue);
 for(let i=0;i<25;i++)image({name:'cache'+i},1,0,0,undefined,6);
 assert.deepEqual(before,image(blue),'Seed survives texture eviction');
 assert.equal(JSON.stringify([system,gas,lava,blue]),reference,'No catalog mutations');
 console.log('Planet materials passed palette, thermal, phase, shading, seek, cache and catalog checks.')
})().catch(error=>{console.error(error);process.exitCode=1});
