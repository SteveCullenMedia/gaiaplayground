// Review 001 harness (read-only): mesh-size switch, shared sphere(n) cache,
// screen-fixed limb jets, polar cap, and a Node micro-benchmark of disk() and
// starUV(). Node timings are V8 on this container, NOT iPad/Mac Safari numbers;
// they omit putImageData/drawImage and compositing.
// Run: node --expose-gc docs/reviews/001/surface-probe.cjs
const fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../../../dist',n),'utf8');
let puts=0,putBytes=0;
const document={createElement(){const tile={getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>{puts++;putBytes+=i.data.length;tile.pixels=i.data}})};return tile}};
let src=read('orbits.js')+'\n'+read('explorer/stellar-class.js')+'\n'+read('explorer/tours.js');
src=src.replace('return {starFrame,hotSurface,','return {starFrame,starUV,sphere,surface,hotSurface,');
const T=Function('document','get','clamp',src+';return Tours')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
const out=[];const log=(...a)=>{out.push(a.join(' '));console.log(...a)};
const lum=(px,i)=>.3*px[i]+.59*px[i+1]+.11*px[i+2];
function box(px,n,f){ // box-downsample n x n RGBA by factor f -> luminance array
 const m=n/f,o=new Float64Array(m*m),a=new Float64Array(m*m);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=4*(y*n+x),k=Math.floor(y/f)*m+Math.floor(x/f);o[k]+=lum(px,i)*px[i+3]/255;a[k]+=px[i+3]/255}
 for(let k=0;k<m*m;k++){o[k]/=f*f;a[k]/=f*f}
 return {o,a,m}
}
(async()=>{
 await T.ready();
 const kap=T.system('kap And').star,trap=T.system('TRAPPIST-1').star,kelt=T.system('KELT-9').star;
 const pose={rotation:-.36,tilt:.88};
 const frameOf=(p,v)=>T.starFrame(v,T.surface(p,true).photosphere.tilt);
 const tile=(p,r,t,v)=>T.disk(p,r,t,true,0,0,undefined,undefined,undefined,frameOf(p,v)).pixels.slice();
 // 1. Mesh switch at r=58 (n 96 -> 384). Compare at equal display size.
 for(const p of [kap,trap]){
  const lo=tile(p,57.9,3,pose),hi=tile(p,58.1,3,pose);
  const L=box(lo,96,1),H=box(hi,384,4);
  let d=0,c=0;for(let k=0;k<L.o.length;k++)if(L.a[k]>.99&&H.a[k]>.99){d+=Math.abs(L.o[k]-H.o[k]);c++}
  // Reference: same mesh, a tiny camera move (what a user expects frame to frame).
  const lo2=tile(p,57.9,3,{...pose,rotation:pose.rotation+.007}),L2=box(lo2,96,1);
  let e=0;for(let k=0;k<L.o.length;k++)if(L.a[k]>.99&&L2.a[k]>.99)e+=Math.abs(L.o[k]-L2.o[k]);
  // High-frequency energy (pixel-to-pixel luminance steps) as a sharpness/aliasing proxy.
  const hf=(o,m)=>{let s=0,q=0;for(let y=1;y<m-1;y++)for(let x=1;x<m-1;x++){const k=y*m+x;if(o[k]>0&&o[k+1]>0){s+=Math.abs(o[k]-o[k+1]);q++}}return s/q};
  log('[mesh] '+p.name+': mean |lum| jump 57.9->58.1 px radius =',(d/c).toFixed(2),'vs one 1px drag step at n=96:',(e/c).toFixed(2),'; HF energy n96',hf(L.o,96).toFixed(2),'vs n384 box-filtered',hf(H.o,96).toFixed(2))
 }
 // 2. Two stars in one frame sharing sphere(n): correctness and cache thrash.
 {
  const a1=tile(kap,200,1,pose),b1=tile(kelt,200,1,{rotation:1,tilt:.3}),a2=tile(kap,200,1,pose);
  let same=a1.length===a2.length;for(let i=0;i<a1.length&&same;i++)same=a1[i]===a2[i];
  const m=T.sphere(384);
  puts=0;tile(kap,200,1,pose);tile(kap,200,1,pose);const single=puts;
  puts=0;tile(kap,200,1,pose);tile(kelt,200,1,{rotation:1,tilt:.3});tile(kap,200,1,pose);tile(kelt,200,1,{rotation:1,tilt:.3});
  log('[shared] alternating stars reproduce identical pixels:',same,'; re-shades for 2 calls same star/time:',single,'; for 4 alternating calls:',puts,'(every call recomputes starUV + shading)')
 }
 // 3. Limb jets (TRAPPIST-1 atmosphere) ignore the camera.
 {
  const jets=v=>{const segs=[];let cur=[];const ctx={save(){},restore(){},translate(){},rotate(){},fillRect(){},arc(){},
   createRadialGradient:()=>({addColorStop(){}}),beginPath(){cur=[]},moveTo(x,y){cur.push(x,y)},lineTo(x,y){cur.push(x,y)},
   stroke(){if(String(this.strokeStyle).startsWith('rgba(255,91,26'))segs.push(cur.join(','))},drawImage(){}};
   T.sun(ctx,trap,0,0,200,5,v);return segs.join('|')};
  const a=jets(pose),b=jets({rotation:pose.rotation+1.2,tilt:-.4});
  log('[limb] TRAPPIST-1 chromospheric limb jets identical under a 1.2 rad + tilt camera change:',a===b,'(screen-fixed; surface/arcades move)')
 }
 // 4. Polar cap: field and wave amplitude near a visible pole.
 {
  const v={eye:[0,0,-4],f:[0,0,1],r:[1,0,0],u:[0,1,0]},m=frameOf(kap,v);
  // Put the pole at disk centre: camera along the spin axis.
  const axis=[m[1],m[4],m[7]];// screen components of spin axis for front view (body->screen)
  const C=[[1,0,0],[0,-1,0],[0,0,-1]],w=[0,1,2].map(i=>C[0][i]*axis[0]+C[1][i]*axis[1]+C[2][i]*axis[2]);
  const eye=w.map(x=>x*4),f=w.map(x=>-x),up=Math.abs(w[1])>.9?[1,0,0]:[0,1,0];
  const r=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]].map(x=>-x),rl=Math.hypot(...r),R=r.map(x=>x/rl);
  const U=[f[1]*R[2]-f[2]*R[1],f[2]*R[0]-f[0]*R[2],f[0]*R[1]-f[1]*R[0]];
  const px=tile(kap,200,2,{eye,f,r:R,u:U}),n=384;
  const ring=(r0,r1)=>{let s=0,s2=0,c=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(x+.5)/n*2-1,dy=(y+.5)/n*2-1,q=Math.hypot(dx,dy);if(q>=r0&&q<r1){const l=lum(px,4*(y*n+x));s+=l;s2+=l*l;c++}}const m=s/c;return Math.sqrt(s2/c-m*m)};
  log('[pole] kap And viewed pole-on: luminance std-dev within 0.10 R of pole',ring(0,.1).toFixed(2),'vs annulus 0.35-0.45 R',ring(.35,.45).toFixed(2))
 }
 // 5. Micro-benchmark (Node, this container). Per call ms.
 const bench=(label,fn,N)=>{for(let i=0;i<3;i++)fn(i);const t=process.hrtime.bigint();for(let i=0;i<N;i++)fn(i);const ms=Number(process.hrtime.bigint()-t)/1e6/N;log('[bench] '+label+':',ms.toFixed(3),'ms/call');return ms};
 for(const [n,r] of [[96,50],[384,200]]){
  const mesh=T.sphere(n);
  bench('starUV n='+n+' (camera moved every call)',i=>{mesh.axes=null;T.starUV(mesh,frameOf(kap,{rotation:i*.01,tilt:.88}))},n===96?400:60);
  for(const p of [kap,trap]){
   bench('disk() '+p.name+' n='+n+' time advancing, camera still',i=>T.disk(p,r,i*.016,true,0,0,undefined,undefined,undefined,frameOf(p,pose)),n===96?400:60);
   bench('disk() '+p.name+' n='+n+' drag (camera + time change)',i=>T.disk(p,r,i*.016,true,0,0,undefined,undefined,undefined,frameOf(p,{rotation:i*.01,tilt:.88})),n===96?400:60);
  }
  log('[bench] putImageData payload n='+n+':',(n*n*4/1024).toFixed(0),'KiB per changed frame; visible pixels',Math.round(Math.PI*n*n/4))
 }
 const ctx={save(){},restore(){},translate(){},rotate(){},fillRect(){},arc(){},createRadialGradient:()=>({addColorStop(){}}),beginPath(){},moveTo(){},lineTo(){},stroke(){},drawImage(){}};
 for(const p of [kap,trap]){
  if(global.gc)gc();const h0=process.memoryUsage().heapUsed;let N=200;
  const ms=bench('sun() full '+p.name+' r=230 drag',i=>T.sun(ctx,p,0,0,230,i*.016,{rotation:i*.01,tilt:.88}),N);
  log('[alloc] sun() '+p.name+' approx heap growth per frame (no GC forced):',((process.memoryUsage().heapUsed-h0)/(N+3)/1024).toFixed(1),'KiB')
 }
 fs.writeFileSync(path.join(__dirname,'surface-probe.out.txt'),out.join('\n')+'\n')
})().catch(e=>{console.error(e);process.exitCode=1});
