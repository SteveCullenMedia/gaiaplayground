// Review 001 harness (read-only). Numerically tracks stellar surface points
// through starFrame/starUV and compares them with the orbit projections used
// by Systems (observatory.js paint/xy), guided tours (tours.js render/project)
// and Space (space-orbits.js cam). Run: node docs/reviews/001/rotation-probe.cjs
// The shipped tours.js is loaded unmodified except that its return statement
// also exposes internals, in memory only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'../../../dist',n),'utf8');
const document={createElement(){const tile={getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>{tile.pixels=i.data}})};return tile}};
let src=read('sightlines.js')+'\n'+read('geometry.js')+'\n'+read('photometry.js')+'\n'+read('orbits.js')+'\n'+read('explorer/stellar-class.js')+'\n'+read('explorer/tours.js');
src+='\n'+read('explorer/space-ephemeris.js');
src=src.replace('return {starFrame,hotSurface,','return {starFrame,starUV,sphere,surface,projectStar,hotSurface,');
const T=Function('document','get','clamp',src+';Tours.E=SpaceEphemeris;return Tours')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
const {cos,sin,acos,hypot,PI}=Math,deg=x=>x*180/PI;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=hypot(...a);return a.map(x=>x/l)};
const col=(m,j)=>[m[j],m[3+j],m[6+j]];               // body axis j on screen (right, down, near)
const out=[];const log=(...a)=>{out.push(a.join(' '));console.log(...a)};
(async()=>{
 await T.ready();
 const kap=T.system('kap And').star,tilt=T.surface(kap,true).photosphere.tilt;
 log('kap And seeded illustrative tilt',tilt.toFixed(4),'rad');
 // 1. Systems: orbital plane basis on screen, from observatory.js xy().
 function systemsPlane(rotation,t){
  const cs=cos(rotation),sn=sin(rotation);
  return [[cs,sn*cos(t),sn*sin(t)],[-sn,cs*cos(t),cs*sin(t)]]
 }
 let worst=0,rigid=0;
 for(let a=-3;a<=3;a+=.25)for(let b=-1.5;b<=1.5;b+=.25){
  const m=T.starFrame({rotation:a,tilt:b},tilt),[X,Y]=systemsPlane(a,b),N=cross(X,Y);
  worst=Math.max(worst,Math.abs(dot(col(m,1),N)));
  // Body frame expressed in the orbital frame must not depend on the pose.
  const inPlane=[dot(col(m,1),X),dot(col(m,1),Y),dot(col(m,1),N)];
  rigid=Math.max(rigid,hypot(inPlane[0]-(-sin(tilt)),inPlane[1]-cos(tilt),inPlane[2]))
 }
 log('[Systems] max |spin axis . orbit normal| over 325 poses =',worst.toExponential(2),'=> obliquity',deg(acos(worst)).toFixed(1),'deg');
 log('[Systems] spin axis in orbital frame = (-sin tilt, cos tilt, 0); max deviation',rigid.toExponential(2),'(rigid with the orbits)');
 // 2. Guided tour: tours.js render passes {rotation:angle,tilt:acos(-tilt)}.
 worst=0;
 for(let a=-3;a<=3;a+=.3)for(const tl of [.18,.33,.48]){
  const inc=Math.sqrt(1-tl*tl),m=T.starFrame({rotation:a,tilt:acos(-tl)},tilt);
  const X=[cos(a),-tl*sin(a),inc*sin(a)],Y=[-sin(a),-tl*cos(a),inc*cos(a)];
  worst=Math.max(worst,Math.abs(dot(col(m,1),cross(X,Y))))
 }
 log('[Tours]   max |spin axis . orbit normal| =',worst.toExponential(2));
 // 3. Space: body -> world via the camera. cam(v)=[v.r,-v.u,v.f]; near=-f.
 function spaceWorld(view){
  const m=T.starFrame(view,tilt),C=[view.r,view.u.map(x=>-x),view.f.map(x=>-x)];
  // world = C^T * screen, screen = m * body
  const axis=j=>{const s=col(m,j);return [0,1,2].map(i=>C[0][i]*s[0]+C[1][i]*s[1]+C[2][i]*s[2])};
  return {spin:axis(1),m,ortho:[0,1,2].map(i=>[0,1,2].map(j=>dot(col(m,i),col(m,j))-(i===j))).flat().reduce((s,x)=>Math.max(s,Math.abs(x)),0)}
 }
 function lookAt(eye,target=[0,0,0],up=[0,1,0],roll=0){
  const f=norm(target.map((x,i)=>x-eye[i]));let r=norm(cross(f,up).map(x=>-x));// r so that r x u = f
  let u=cross(f,r);
  if(roll){const c=cos(roll),s=sin(roll);[r,u]=[r.map((v,i)=>v*c+u[i]*s),u.map((v,i)=>v*c-r[i]*s)]}
  assert(Math.abs(dot(cross(r,u),f)-1)<1e-9);
  return {eye,f,r,u}
 }
 const ref=spaceWorld(lookAt([0,0,-4])).spin;let spread=0,orth=0;
 for(let i=0;i<200;i++){
  const th=i*2.399,z=1-2*(i+.5)/200,s=Math.sqrt(1-z*z),eye=[3*s*cos(th),3*z,3*s*sin(th)].map(x=>x*(1+i%3));
  const v=spaceWorld(lookAt(eye,[0,0,0],Math.abs(z)>.95?[1,0,0]:[0,1,0],(i%5)*.4));
  spread=Math.max(spread,deg(acos(Math.min(1,dot(v.spin,ref)))));orth=Math.max(orth,v.ortho)
 }
 log('[Space]   centred camera, 200 orbits/rolls/zooms: world spin axis drift max',spread.toFixed(2),'deg; frame orthonormality error',orth.toExponential(2));
 log('[Space]   world spin axis',ref.map(x=>x.toFixed(3)).join(','),'(ephemeris orbit normal for i=90 deg is +/-Y; angle to Y',deg(acos(Math.abs(ref[1]))).toFixed(1),'deg = seeded tilt)');
 // Steering a fixed free camera: f off the star.
 let steer=0,steerOrtho=0;
 for(const off of [.05,.2,.4,.6]){
  const base=lookAt([0,0,-4]),eye=base.eye;
  const g=lookAt(eye,[4*Math.tan(off),0,0]);
  const v=spaceWorld(g);steer=Math.max(steer,deg(acos(Math.min(1,dot(v.spin,ref)))));steerOrtho=Math.max(steerOrtho,v.ortho);
  // Compare the drawn on-screen axis with a true perspective projection of
  // the physical axis (finite difference of the pinhole projection at the star).
  const P=[0,0,0],A=ref,proj=q=>{const w=q.map((x,i)=>x-eye[i]),z=dot(w,g.f);return [dot(w,g.r)/z,-dot(w,g.u)/z]};
  const p0=proj(P),p1=proj(P.map((x,i)=>x+1e-5*A[i])),truth=norm([p1[0]-p0[0],p1[1]-p0[1],0]);
  const m=T.starFrame(g,tilt),drawn=norm([m[1],m[4],0]);
  log('[Space]   steer',deg(off).toFixed(0),'deg off-axis: drawn vs perspective-projected spin axis differ by',deg(acos(Math.min(1,Math.abs(dot(drawn,truth))))).toFixed(3),'deg; ortho err',v.ortho.toExponential(2))
 }
 // Rotation sense. Surface longitude decreases with time (lon=g.lon-spin*t*tau):
 // angular velocity is -Y_body. Compare with the orbit's angular momentum.
 {
  const v=spaceWorld(lookAt([0,0,-4])),m=v.m,C=[[1,0,0],[0,-1,0],[0,0,-1]];
  const w=col(m,1).map(x=>-x),ww=[0,1,2].map(i=>C[0][i]*w[0]+C[1][i]*w[1]+C[2][i]*w[2]);
  // SpaceEphemeris.project with w=0: pos=[-x, ci*y, -si*y]; L ~ -(0,si,ci).
  for(const name of ['kap And','KELT-9','TRAPPIST-1','HD 189733','WASP-121']){
   const model=T.system(name);if(!model){log('  missing',name);continue}
   const st=T.surface(model.star,true).photosphere,mm=T.starFrame(lookAt([0,0,-4]),st.tilt);
   const om=col(mm,1).map(x=>-x),W=[om[0],-om[1],-om[2]];
   const p=model.plotted[0],per=p.period||1,a=T.E.position(p,1000),b=T.E.position(p,1000+per*.01);
   const L=norm(cross(a,b.map((x,i)=>x-a[i])));
   log('[Space]   '+name+' ('+p.name+'): angle(star spin, orbit angular momentum) =',deg(acos(dot(norm(W),L))).toFixed(1),'deg',dot(W,L)>0?'prograde':'RETROGRADE')
  }
 }
 // 4. Track a fixed surface point through a Systems drag sequence.
 {
  const P=norm([.3,.2,.93]);let pose={rotation:-.36,tilt:.88};const track=[];
  const seq=[[40,0],[40,0],[-80,0],[0,40],[0,-40],[30,30],[-30,-30]];
  const where=p=>{const m=T.starFrame(p,tilt);return T.projectStar(m,...P)};
  track.push(where(pose));
  for(const [dx,dy] of seq){pose={rotation:pose.rotation+dx*.007,tilt:Math.min(1.55,Math.max(-1.55,pose.tilt-dy*.007))};track.push(where(pose))}
  log('[Systems] surface point through drags (x,y,near):',track.map(q=>q.map(v=>v.toFixed(2)).join('/')).join('  '));
  log('[Systems] returns to start after reversal:',hypot(...track[0].map((v,i)=>v-track[3][i]))<1e-12&&hypot(...track[0].map((v,i)=>v-track[7][i]))<1e-12);
  // Drag direction: d(screen x)/d(rotation) for the near side of the orbit.
  const [X,Y]=systemsPlane(-.36,.88),near=Y[2]>0?Y:Y.map(x=>-x),[X2,Y2]=systemsPlane(-.36+.01,.88);
  const near2=Y[2]>0?Y2:Y2.map(x=>-x);
  log('[Systems] drag right (+dx): near side of orbit moves',near2[0]-near[0]>0?'right (grab)':'LEFT (opposite of grab)',
   '; drag down (+dy): near side moves',(()=>{const [,a]=systemsPlane(-.36,.88-.01);const b=Y[2]>0?a:a.map(x=>-x);return b[1]-near[1]>0?'down (grab)':'up'})())
 }
 fs.writeFileSync(path.join(__dirname,'rotation-probe.out.txt'),out.join('\n')+'\n')
})().catch(e=>{console.error(e);process.exitCode=1});
