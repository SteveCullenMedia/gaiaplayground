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
const [T,Orbits]=Function('document','get','clamp',source+';return [Tours,Orbits]')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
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
 // The spin axis follows the orbit normal, up to the illustrative tilt, and
 // the star turns in the same sense as its planets in Systems and tours.
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const lead=T.system('kap And').plotted[0],p0=Orbits.position(lead,1),p1=Orbits.position(lead,1+lead.period*.01);
 assert(p0[0]*p1[1]-p0[1]*p1[0]>0,'Planets orbit about +Z in the orbital plane');
 // Guided tours pass tilt=acos(-k) for k in .18–.48 with the same plane basis.
 for(const a of [-2.5,-.36,0,.37,Math.PI/2,2])for(const b of [-1.5,-.41,0,.88,1.5,...[.18,.33,.48].map(k=>Math.acos(-k))]){
  const m=T.starFrame({rotation:a,tilt:b},0),s=Math.sin,c=Math.cos;
  const N=cross([c(a),s(a)*c(b),s(a)*s(b)],[-s(a),c(a)*c(b),c(a)*s(b)]);
  assert(N.every((v,i)=>Math.abs(v+[m[1],m[4],m[7]][i])<1e-12),'Prograde spin about the orbit normal')
 }
 // Space: body +Y is world +Y for every camera, so orbiting the star or
 // zooming never changes the physical axis.
 for(const v of [front,back,{eye:[4,0,0],f:[-1,0,0],r:[0,0,-1],u:[0,1,0]}]){
  const m=T.starFrame(v,0),C=[v.r,v.u.map(x=>-x),v.f.map(x=>-x)];
  const y=[0,1,2].map(i=>C[0][i]*m[1]+C[1][i]*m[4]+C[2][i]*m[7]);
  assert(Math.abs(y[1]-1)<1e-12,'Stellar axis fixed in Space')
 }
 // Visible check: a face-on Systems view shows kap And's bright pole near
 // the disk center, not at the limb.
 const top=frame(kap,0,180,{rotation:0,tilt:0}).pixels;let sx=0,sy=0,sw=0;
 const lum=[];for(let i=0;i<top.length;i+=4)if(top[i+3]===255)lum.push(top[i]+top[i+1]+top[i+2]);
 lum.sort((a,b)=>a-b);const cut=lum[Math.floor(lum.length*.97)];
 for(let i=0;i<top.length;i+=4)if(top[i+3]===255&&top[i]+top[i+1]+top[i+2]>=cut){
  const k=i/4;sx+=Math.hypot((k%384+.5)/192-1,(Math.floor(k/384)+.5)/192-1);sw++
 }
 assert(sx/sw<.5,'Bright pole faces a face-on Systems view, not the limb');
 // Limb jets are rooted on the star: a new camera direction or a Systems
 // drag moves them, a pure zoom does not.
 const jets=(star,v)=>JSON.stringify(frame(star,2,180,v).paths.filter(p=>p[1].startsWith('rgba(255,91,26,')));
 const j0=jets(dwarf,front);
 assert(j0.length>20,'Limb jets drawn');
 assert.equal(j0,jets(dwarf,{...front,eye:[0,0,-9]}),'Zoom keeps the limb jets');
 assert.notEqual(j0,jets(dwarf,{eye:[4,0,0],f:[-1,0,0],r:[0,0,-1],u:[0,1,0]}),'Limb jets follow a Space camera move');
 assert.notEqual(jets(dwarf,{rotation:0,tilt:.9}),jets(dwarf,{rotation:.6,tilt:.9}),'Limb jets follow a Systems drag');
 for(const [k,n] of ['GJ 436','55 Cnc','HD 80606','WASP-121','Proxima Cen'].entries()){
  const p=T.system(n).star;
  for(const t of [-8,0,3.6,13,33,71.5])frame(p,t,[20,39,80,200,140][k])
 }
 {
  // Space and the Earth transit view use SpaceEphemeris positions. Surface
  // longitude decreases with time, so the star's angular velocity is body
  // -Y; with the Space camera convention it must point along the planet's
  // orbital angular momentum (prograde), and in the transit view the near
  // side must cross the disk in the same screen direction as the planet.
  const src=['sightlines.js','geometry.js','photometry.js','orbits.js','sight.js','explorer/stellar-class.js','explorer/tours.js','explorer/space-ephemeris.js'].map(read).join('\n');
  const [S,E]=Function('document','get','clamp',src+';return [Tours,SpaceEphemeris]')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
  await S.ready();
  const unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
  for(const name of ['kap And','KELT-9','TRAPPIST-1','HD 189733','WASP-121']){
   const model=S.system(name),p=model.plotted[0],per=p.period||1;
   const m=S.starFrame(front,0),om=[-m[1],-m[4],-m[7]],W=unit([om[0],-om[1],-om[2]]);
   const a=E.position(p,1000),b=E.position(p,1000+per*.01).map((x,i)=>x-a[i]),L=unit(cross(a,b));
   assert(W[0]*L[0]+W[1]*L[1]+W[2]*L[2]>Math.cos(35*Math.PI/180),'Prograde Space spin: '+name);
   const mid=E.mid(p,1000);
   if(mid!=null&&E.sky(p,mid)?.front){
    const dx=E.sky(p,mid+.001).x-E.sky(p,mid).x,near=-S.starFrame(null,0)[0];
    assert(dx*near>0,'Transit view: surface and planet move the same way: '+name)
   }
  }
 }
 frame(dwarf,8,2);
 console.log('Stellar rotation, granular convection, active regions, flares, limb emission and occlusion verified.')
})().catch(e=>{console.error(e);process.exitCode=1});
