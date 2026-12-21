// Exercise the exact canvas commands used for Space and exported flybys.
// No DOM canvas dependency on the deployment runner.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const document={createElement(){
 const tile={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>tile.pixels=image.data
 })};
 return tile
}};
const source=['orbits.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const T=Function('document','get','clamp',source+';return Tours')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
function frame(star,t,r=180,view){
 const paths=[],halos=[];
 let depth=0,points,last,pixels,maxHeight=0;
 const finite=(...args)=>assert(args.every(Number.isFinite));
 const context={
  save(){depth++},restore(){depth--},translate:finite,rotate:finite,fillRect:finite,arc:finite,
  createRadialGradient(...args){
   finite(...args);
   const entries=[];halos.push({args,entries});
   return {addColorStop(at,color){finite(at);assert(!color.includes('NaN'));entries.push([at,color])}}
  },
  beginPath(){points=[];last=null},
  moveTo(x,y){finite(x,y);last=[x,y];points.push(x,y)},
  lineTo(x,y){
   finite(x,y);
   assert(last&&Math.hypot(last[0]-x,last[1]-y)<.25*r,'Clipped strands never bridge the disk');
   last=[x,y];points.push(x,y);maxHeight=Math.max(maxHeight,Math.hypot(x,y)/r)
  },
  stroke(){
   assert(this.lineWidth>0&&Number.isFinite(this.lineWidth));
   if(points.length)paths.push([!!pixels,this.strokeStyle,this.lineWidth,points])
  },
  drawImage(tile,...args){finite(...args);pixels=tile.pixels.slice()}
 };
 T.sun(context,star,0,0,r,t,view);
 assert.equal(depth,0);assert(pixels);
 return {paths,halos,pixels,maxHeight}
}
(async()=>{
 await T.ready();
 const dwarf=T.system('TRAPPIST-1').star;
 const first=frame(dwarf,0),next=frame(dwarf,.4),burst=frame(dwarf,1.44);
 assert(first.paths.some(p=>p[0])&&first.paths.some(p=>!p[0]),'Near and far plasma');
 assert(first.maxHeight>1.1&&first.maxHeight<1.65,'Prominences extend beyond the limb');
 assert(first.halos.some(h=>h.entries.some(([,c])=>c.includes('255,30,20,'))),'Chromospheric glow');
 assert(burst.halos.some(h=>h.entries.some(([,c])=>c.includes('255,245,241,'))),'Flare kernel');
 assert.notDeepEqual(first.paths,next.paths);
 assert.notDeepEqual(first.pixels,next.pixels);
 assert.deepEqual(frame(dwarf,0),first,'A reverse seek exactly reproduces the surface, jets and flares');
 let spots=0,hot=0;
 for(let i=0;i<first.pixels.length;i+=4){
  const p=first.pixels;
  if(p[i+3]!==255)continue;
  if(p[i]<56)spots++;
  if(p[i+1]>190)hot++
 }
 assert(spots>20&&hot>20,'Cool spots and brighter patches');
 const blue=frame({star:true,name:'Hot control',temp:17300},0);
 assert(blue.paths.length<first.paths.length/4,'Muted magnetic layer on hot stars');
 // Systems, True scale, Close approach. Pausing the simulation freezes
 // the visual clock, but both axes must still reveal new surface detail.
 const kap=T.system('kap And').star,pose={rotation:-.36,tilt:.88};
 assert(T.hotSurface(kap)&&T.hotSurface(T.system('KELT-9').star));
 assert(!T.hotSurface(dwarf)&&!T.hotSurface(T.system('WD 0806-661').star));
 const still=frame(kap,0,230,pose);
 function difference(a,b){
  let sum=0,n=0;
  for(let i=0;i<a.length;i+=4)if(a[i+3]===255){sum+=Math.abs(a[i]-b[i]);n++}
  return sum/n
 }
 for(const v of [{...pose,rotation:.37},{...pose,tilt:-.41}]){
  assert(difference(still.pixels,frame(kap,0,230,v).pixels)>9)
 }
 assert(difference(still.pixels,frame(kap,1,230,pose).pixels)>6);
 assert.deepEqual(frame(kap,0,230,pose),still,'Restoring view restores the entire paused star');
 assert.notDeepEqual(frame(dwarf,0,180,pose).paths,first.paths,'Arcades follow the star');
 const front={eye:[0,0,-4],f:[0,0,1],r:[1,0,0],u:[0,1,0]};
 const back={eye:[0,0,4],f:[0,0,-1],r:[-1,0,0],u:[0,1,0]};
 const face=frame(kap,0,180,front).pixels;
 assert(difference(face,frame(kap,0,180,back).pixels)>8);
 assert.deepEqual(face,frame(kap,0,180,{...front,eye:[0,0,-8]}).pixels,'Zoom preserves hemisphere');
 // A quarter turn must take each screen-space feature with the orbits.
 const rolled=frame(kap,0,180,{rotation:Math.PI/2,tilt:0}).pixels;
 let error=0;
 for(let y=0;y<384;y++)for(let x=0;x<384;x++)
  error+=Math.abs(face[4*(y*384+x)]-rolled[4*(x*384+383-y)]);
 assert(error/(384*384)<.02,'Surface follows orbital roll in the correct direction');
 for(const [k,n] of ['GJ 436','55 Cnc','HD 80606','WASP-121','Proxima Cen'].entries()){
  const p=T.system(n).star;
  for(const t of [-8,0,3.6,13,33,71.5])frame(p,t,[20,39,80,200,140][k])
 }
 frame(dwarf,8,2);
 console.log('Stellar rotation, granular convection, active regions, flares, limb emission and occlusion verified.')
})().catch(e=>{console.error(e);process.exitCode=1});
