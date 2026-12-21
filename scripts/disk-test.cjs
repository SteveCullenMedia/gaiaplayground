// Exercise the exported sphere pixels, independently of browser color management.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const document={createElement(){
 const canvas={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>canvas.pixels=image.data
 })};
 return canvas
}};
const source=['orbits.js','explorer/planet-physics.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const api=Function('document','get','clamp',source+';return Tours')(document,async file=>JSON.parse(read(file)),(x,a,b)=>Math.min(b,Math.max(a,x)));
const frame=(obj,phase,light,t=0,temp)=>api.disk(obj,118,t,!!obj.star,phase,light,temp).pixels.slice();
function power(data,region=()=>true,channel=null){
 const n=Math.sqrt(data.length/4);let sum=0,count=0;
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
  if(!data[i*4+3]||!region(x,y))continue;
  sum+=channel==null?data[i*4]+data[i*4+1]+data[i*4+2]:data[i*4+channel];count++
 }
 assert(count>0);return sum/count
}
(async()=>{
 await api.ready();
 const gas=api.system('GJ 436').plotted[0],rock=api.system('TRAPPIST-1').plotted[2];
 for(const obj of [gas,rock]){
  for(const light of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const pixels=frame(obj,0,light,.4);
   const signed=(x,y)=>x*Math.cos(light)+y*Math.sin(light);
   assert(power(pixels,(x,y)=>signed(x,y)<-.2)>5*power(pixels,(x,y)=>signed(x,y)>.2),'Light faces the star');
  }
  const crescent=frame(obj,-.85,0),full=frame(obj,1,0);
  assert(power(full)>5*power(crescent));
  assert.equal(full[3],0,'Outside disk remains transparent');
  const seek=frame(obj,.3,.2,-.136);
  assert.notDeepEqual(frame(obj,.3,.2,.25),seek);
  assert.deepEqual(frame(obj,.3,.2,-.136),seek);
 }
 const dark=frame(rock,-1,0,0,280),heated=frame(rock,-1,0,0,2100);
 assert(power(heated,undefined,0)>5*power(dark,undefined,0),'Illustrative thermal emission on dark hemisphere');
 assert(power(frame(gas,-1,0),(x,y)=>x*x+y*y>.99)>power(dark)*2,'Atmospheric rim on backlit gas planet');
 const saved=frame(gas,.4,.1,.126);
 for(let i=0;i<25;i++)api.disk({name:'cache '+i},8,i,false);
 assert.deepEqual(frame(gas,.4,.1,.126),saved,'Texture regeneration is deterministic');
 console.log('Verified directional lighting, crescents, thermal emission, atmospheric rim, reverse seek and texture regeneration.')
})().catch(e=>{console.error(e);process.exitCode=1});
