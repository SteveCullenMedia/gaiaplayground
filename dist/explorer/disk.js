'use strict';
// Circumstellar disks drawn only where a disk is resolved in imaging (task 030).
// Numbers and sources: docs/design/DISKS.md. Reading notes: Evidence.disks.
// Optically thin dust: additive light, never occluding, never changing a
// catalog radius, position, orbit, transit curve or measured flux.
// One splat per polar cell: a Gaussian whose screen covariance is the cell's
// projected radial, azimuthal and vertical (scale height) extent, so one code
// path draws face-on rings and edge-on needles in every view.
const Disk=(()=>{
 const {PI,cos,sin,sqrt,hypot,log,exp,min,max}=Math,tau=2*PI,rad=PI/180;
 // r in AU. inc: sky inclination (deg) in the same convention as the planets'
 // catalog i, so a disk and orbits seen to turn the same way share a sign.
 // Each component: in/out = half-brightness edges (AU), edge = edge softness
 // (fraction of radius), h = aspect ratio H/r, w = relative brightness,
 // tilt = inclination relative to the main plane about the shared node (deg).
 // color: scattering colour relative to starlight ([r,g,b]) where an imaging
 // paper measured it; null = neutral grey, illustrative.
 // g: Henyey-Greenstein asymmetry (forward scattering), illustrative value in
 // the range fitted to debris disks, kept modest so the near side never
 // washes out the view; the protoplanetary disk gets a stronger one.
 const T={
  // Values tagged in docs/design/DISKS.md: verified against the abstract, or illustrative.
  'bet Pic':{inc:90,g:.3,color:[1.1,1,.91],comps:[
   {in:50,out:150,edge:.25,h:.019,w:.7},
   {in:50,out:150,edge:.25,h:.155,w:.3},
   {in:150,out:250,edge:.6,h:.08,w:.2,halo:true},
   {in:80,out:150,edge:.15,h:.04,w:.35,tilt:5,label:'warp'}]},
  'AU Mic':{inc:89.5,g:.35,color:[.86,.95,1.12],comps:[
   {in:8.8,out:40,edge:.15,h:.031,w:1},
   {in:40,out:60,edge:.5,h:.04,w:.35,halo:true}],
   // Boccaletti et al. (2015, 2018): five features on the SE side moving
   // outward at 4-12 km/s ([AU, height AU, km/s]). Heights and the
   // replay cycle are illustrative.
   features:[[12,1.5,4],[22,2.5,5.5],[33,3,7],[45,3.5,8.5],[57,4,10]]},
  'HR 8799':{inc:40,g:.3,color:null,comps:[
   {in:145,out:429,edge:.25,h:.06,w:1}]},
  'eps Eri':{inc:34,g:.3,color:null,comps:[
   {in:63,out:75,edge:.06,h:.04,w:1}]},
  'PDS 70':{inc:128.3,g:.4,color:null,comps:[
   {in:.5,out:18,edge:.3,h:.08,w:.45},
   {in:54,out:100,edge:.12,h:.09,w:1}],accreting:['PDS 70 b','PDS 70 c']}
 };
 const has=name=>Object.hasOwn(T,name);
 // ?disks=0 turns the layer off, ?disks=low forces the low tier.
 let tier='high',reduced=false;
 try{
  const q=new URLSearchParams(globalThis.location?.search||'').get('disks');
  tier=q==='0'?'off':q==='low'||(globalThis.navigator?.hardwareConcurrency||8)<=4?'low':'high';
  reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 }catch{}
 const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 // Radial optical depth profile: soft rise at in, soft fall at out (a halo
 // falls as a power law instead). Peak 1.
 function profile(c,r){
  const ri=c.in*c.edge,ro=c.out*c.edge;
  const up=smooth((r-c.in+ri)/(2*ri||1));
  const down=c.halo?(r<=c.in?1:(c.in/r)**2*smooth((c.out-r)/ro+.5)):smooth((c.out-r)/(2*ro||1)+.5);
  return up*down
 }
 // Starlight colour from temperature (approximate blackbody in sRGB, 0-1).
 function starlight(k){
  const t=min(400,max(10,(k||5800)/100));
  const r=t<=66?1:min(1,1.293*(t-60)**-.1332);
  const g=t<=66?min(1,max(0,.39*log(t)-.632)):min(1,1.13*(t-60)**-.0755);
  const b=t>=66?1:t<=19?0:min(1,max(0,.543*log(t-10)-1.196));
  return [r,g,b]
 }
 const sprites=new Map();
 function sprite(rgb){
  const key=rgb.map(v=>Math.round(v*255)).join(',');
  if(sprites.has(key))return sprites.get(key);
  const n=32,canvas=Object.assign(document.createElement('canvas'),{width:n,height:n});
  const g=canvas.getContext('2d'),img=g.createImageData(n,n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i+.5)/n*6-3,y=(j+.5)/n*6-3,a=exp(-(x*x+y*y)/2),o=(j*n+i)*4;
   img.data[o]=255*rgb[0];img.data[o+1]=255*rgb[1];img.data[o+2]=255*rgb[2];img.data[o+3]=Math.round(255*a)
  }
  g.putImageData(img,0,0);sprites.set(key,canvas);return canvas
 }
 // Henyey-Greenstein phase, normalised to 1 at 90° scattering.
 const hg=(g,mu)=>((1+g*g)/(1+g*g-2*g*mu))**1.5;
 const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
 // Basis of a component. frame 'plane': the common illustrative orbital plane
 // of Systems and flybys (x, y in plane, z up). frame 'sky': SpaceEphemeris
 // axes (observer down +Z, the unconstrained node horizontal), at the disk's
 // measured inclination; the node is shared with the drawn orbits (assumed).
 function basis(d,c,frame){
  let e1=[1,0,0],e2=[0,1,0],n=[0,0,1];
  if(frame==='sky'){const i=d.inc*rad;e2=[0,cos(i),-sin(i)];n=[0,sin(i),cos(i)]}
  if(c.tilt){const t=c.tilt*rad,E2=e2;e2=add(E2.map(v=>v*cos(t)),n,sin(t));n=add(n.map(v=>v*cos(t)),E2,-sin(t))}
  return {e1,e2,n}
 }
 // Splats for one pass. view: {project(P)->[x,y,dist]|null, toward(P)->unit,
 // map(r)->display radius (default identity), starDist, alpha, temp, days,
 // frame}. pass: false = behind the star (draw before it), true = in front.
 function layer(c,name,view,pass){
  const d=T[name];
  if(!d||tier==='off'||!(view.alpha>.003))return 0;
  const map=view.map||(r=>r),low=tier==='low'||view.low,nr=low?7:13,na=low?40:84;
  const tint=starlight(view.temp),col=d.color||[1,1,1];
  const rgb=tint.map((v,i)=>min(1,v*col[i]));
  const image=sprite(rgb),base=view.base??.3;
  let drawn=0;
  // Dust is smooth: splat at 1/DOWN resolution into a scratch canvas, then
  // add it to the view in one upscaled draw (fill cost / DOWN²).
  const out=c,M=c.getTransform?c.getTransform():{a:1,b:0,c:0,d:1,e:0,f:0},g=scratch(c);
  const k=g?1/DOWN:1,m={a:M.a*k,b:M.b*k,c:M.c*k,d:M.d*k,e:M.e*k,f:M.f*k};
  c=g||c;
  c.save();c.globalCompositeOperation='lighter';
  const abs=Math.abs,W=c.canvas?.width||1e5,H=c.canvas?.height||1e5;
  const splat=(P,A,B,U,weight)=>{
   const p=view.project(P);if(!p||(p[2]<view.starDist)!==pass)return;
   const pa=view.project(add(P,A)),pb=view.project(add(P,B)),pu=view.project(add(P,U));
   if(!pa||!pb||!pu)return;
   const a=[pa[0]-p[0],pa[1]-p[1]],b=[pb[0]-p[0],pb[1]-p[1]],u=[pu[0]-p[0],pu[1]-p[1]];
   const la=hypot(...A),lb=hypot(...B),lu=hypot(...U);
   // Local px per display unit (exact for an orthographic projection).
   const k2=((a[0]**2+a[1]**2)/(la*la)+(b[0]**2+b[1]**2)/(lb*lb)+(u[0]**2+u[1]**2)/(lu*lu))/2;
   if(!(k2>0))return;
   const sxx=.3*a[0]*a[0]+.55*b[0]*b[0]+u[0]*u[0]+.3,sxy=.3*a[0]*a[1]+.55*b[0]*b[1]+u[0]*u[1],syy=.3*a[1]*a[1]+.55*b[1]*b[1]+u[1]*u[1]+.3;
   const l11=sqrt(sxx),l21=sxy/l11,l22=sqrt(max(.09,syy-l21*l21));
   const alpha=min(1,base*2.4*weight*la*lb*k2/(2*PI*l11*l22))*view.alpha;
   if(alpha<.002)return;
   // Compose with the caller's transform (device pixel ratio) and cull.
   const e=m.a*p[0]+m.c*p[1]+m.e,f=m.b*p[0]+m.d*p[1]+m.f,ext=3*(l11+l22+abs(l21))*max(abs(m.a)+abs(m.c),abs(m.b)+abs(m.d));
   if(e+ext<0||e-ext>W||f+ext<0||f-ext>H)return;
   c.globalAlpha=alpha;c.setTransform(m.a*l11+m.c*l21,m.b*l11+m.d*l21,m.c*l22,m.d*l22,e,f);c.drawImage(image,-3,-3,6,6);drawn++
  };
  for(const comp of d.comps){
   const {e1,e2,n}=basis(d,comp,view.frame);
   const lo=comp.in*(1-comp.edge),hi=comp.halo?comp.out:comp.out*(1+comp.edge);
   for(let i=0;i<nr;i++){
    // Cells evenly spaced in log radius, so rings keep detail inside and out.
    const r0=lo*(hi/lo)**(i/nr),r1=lo*(hi/lo)**((i+1)/nr),r=sqrt(r0*r1);
    const R=map(r),dR=max(1e-6,map(r1)-map(r0)),dz=comp.h*R,dt=tau/na;
    const surface=profile(comp,r)*comp.w*(comp.in/r)**(comp.halo?0:.5);
    if(surface<.004)continue;
    for(let j=0;j<na;j++){
     const t=(j+.5)*dt,ct=cos(t),st=sin(t);
     const radial=add(e1.map(v=>v*ct),e2,st),tangent=add(e1.map(v=>-v*st),e2,ct);
     const P=radial.map(v=>v*R),to=view.toward(P),mu=(radial[0]*to[0]+radial[1]*to[1]+radial[2]*to[2]);
     splat(P,radial.map(v=>v*dR),tangent.map(v=>v*R*dt),n.map(v=>v*dz),surface*hg(d.g,mu)/hg(d.g,0)*.7)
    }
   }
  }
  // AU Mic: the moving features, outward at their measured speeds on the
  // simulated clock (1 km/s = 5.775e-4 AU/day), replayed every 70 AU.
  if(d.features){
   const {e1,n}=basis(d,d.comps[0],view.frame),days=reduced?0:view.days||0;
   for(const [r0,z,speed] of d.features){
    const r=10+((r0-10+speed*5.775e-4*days)%70+70)%70,R=map(r),dR=map(r+1.5)-map(r-1.5);
    const P=add(e1.map(v=>v*R),n,z*R/r),to=view.toward(P),mu=e1[0]*to[0]+e1[1]*to[1]+e1[2]*to[2];
    splat(P,e1.map(v=>v*dR),n.map(v=>v*dR*.8),n.map(v=>v*dR*.4),.6*smooth((80-r)/15)*hg(d.g,mu)/hg(d.g,0))
   }
  }
  c.restore();
  if(g&&drawn){
   out.save();out.setTransform(1,0,0,1,0,0);out.globalCompositeOperation='lighter';out.globalAlpha=1;out.imageSmoothingEnabled=true;
   out.drawImage(g.canvas,0,0,g.canvas.width*DOWN,g.canvas.height*DOWN);out.restore()
  }
  return drawn
 }
 const DOWN=3;let spare=null;
 function scratch(c){
  if(typeof document==='undefined'||typeof c.canvas?.getContext!=='function'||!c.canvas.width)return null;
  const w=Math.ceil(c.canvas.width/DOWN),h=Math.ceil(c.canvas.height/DOWN);
  spare||=document.createElement('canvas');
  if(spare.width!==w||spare.height!==h){spare.width=w;spare.height=h}
  const g=spare.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);return g
 }
 // Systems (observatory.js): xy(), s px/AU, tilt, from its paint().
 function systems(c,name,{xy,s,tilt,rotation,temp,alpha=1,days=0}){
  if(!has(name)||tier==='off')return null;
  const ct=cos(tilt),st=sin(tilt),cs=cos(rotation),sn=sin(rotation),V=[sn*st,cs*st,ct];
  const star=xy([0,0]);
  const view={frame:'plane',temp,alpha,days,base:.07,starDist:-star[2]*s,
   project:P=>{const q=xy([P[0],P[1]]);return [q[0],q[1]-s*P[2]*st,-(q[2]+P[2]*ct)*s]},toward:()=>V};
  return pass=>layer(c,name,view,pass)
 }
 // Flyby (tours.js render): compressed lanes. Radii map through the planets'
 // lanes in log radius; beyond the outermost lane a gentle log extension keeps
 // the disk outside the orbits it surrounds. Aspect ratios are kept.
 function lanes(pairs){
  const ps=pairs.filter(([a,l])=>a>0&&l>0).sort((x,y)=>x[0]-y[0]);
  if(!ps.length)return r=>r;
  return r=>{
   if(r<=ps[0][0])return ps[0][1]*r/ps[0][0];
   for(let i=1;i<ps.length;i++)if(r<=ps[i][0]){
    const [a0,l0]=ps[i-1],[a1,l1]=ps[i];return l0+(l1-l0)*log(r/a0)/log(a1/a0)
   }
   const [a,l]=ps.at(-1);return l+.25*log(r/a)
  }
 }
 function flyby(c,name,{x,y,factor,angle,tilt,inclination,perspective,pairs,temp,alpha=1,days=0}){
  if(!has(name)||tier==='off')return null;
  const sa=sin(angle),ca=cos(angle),map=lanes(pairs);
  const V=[sa*inclination,ca*inclination,tilt];
  const view={frame:'plane',temp,alpha,days,map,base:.08,starDist:0,low:tier==='low',
   project:P=>{
    const z=factor*(P[0]*sa+P[1]*ca),d=perspective(z),up=z*tilt-factor*P[2]*inclination;
    return [x+factor*(P[0]*ca-P[1]*sa)*d,y-up*d,-(z*inclination+factor*P[2]*tilt)]
   },toward:()=>V};
  return pass=>layer(c,name,view,pass)
 }
 // Space (space-orbits.js draw): perspective camera, faint, sky frame.
 function space(c,name,{cam,eye,scale,cx,cy,near,temp,alpha=1,days=0}){
  if(!has(name)||tier==='off')return null;
  const sun=cam(eye.map(v=>-v));
  const view={frame:'sky',temp,alpha,days,base:.014,starDist:sun[2],low:true,
   // Dust nearer the camera than a third of the star's distance is skipped:
   // it would wash out the view and cost fill.
   project:P=>{const q=cam([P[0]-eye[0],P[1]-eye[1],P[2]-eye[2]]);return q[2]>max(near,.33*sun[2])?[cx+q[0]*scale/q[2],cy+q[1]*scale/q[2],q[2]]:null},
   toward:P=>{const v=[eye[0]-P[0],eye[1]-P[1],eye[2]-P[2]],l=hypot(...v)||1;return v.map(x=>x/l)}};
  return pass=>layer(c,name,view,pass)
 }
 // Inspector panel: what is drawn from imaging and what is illustrative.
 // Reading notes and sources live in Evidence.disks (evidence.js).
 function panel(name){
  const notes=typeof Evidence!=='undefined'&&Evidence.disks?.[name];
  if(!notes||typeof document==='undefined')return [];
  const make=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e};
  const TAG={observed:['Observed','Measured in published images.'],inferred:['Derived','Inferred from unresolved data with a model.'],illustrative:['Illustration','Artistic. It never changes a measured value.']};
  const box=make('details','hp-panel ev-notes disk-notes'),body=make('div','hp-body');
  box.append(make('summary',null,has(name)?'Dust disk · resolved in images':'Dust · infrared excess'),body);
  for(const n of notes){
   if(!TAG[n.evidence]||!n.credit||!/^https?:\/\//.test(n.source||''))continue;
   const row=make('div','hp-row'),v=make('span','hp-v'),tags=make('span','hp-tags');
   const badge=make('i','hp-badge hp-'+(n.evidence==='inferred'?'derived':n.evidence),TAG[n.evidence][0]);badge.title=TAG[n.evidence][1];
   const a=make('a','hp-ref','↗');a.href=n.source;a.target='_blank';a.rel='noopener noreferrer';a.title=n.credit;a.setAttribute('aria-label','Reference: '+n.credit);
   tags.append(badge,a);v.append(make('span','hp-k',n.credit),tags);row.append(make('span','hp-k',n.effect),v);body.append(row)
  }
  body.append(make('p','hp-note',has(name)?'Systems, flybys and Space draw the disk at the imaged radii and inclination. Orbits, positions, radii and light curves are not changed by it.':'No image resolves this dust, so no ring is drawn.'));
  return [box]
 }
 // Smallest Systems zoom that still frames the imaged disk (default floor
 // otherwise): extent / outer radius of the brightest component.
 function reach(name,extent,floor){
  const d=T[name];if(!d||!(extent>0))return floor;
  const R=max(...d.comps.filter(c=>!c.halo).map(c=>c.out));
  return min(floor,extent/(1.1*R))
 }
 return Object.freeze({has,reach,info:name=>T[name]||null,layer,systems,flyby,space,lanes,panel,starlight,get tier(){return tier},set tier(v){tier=v}})
})();
