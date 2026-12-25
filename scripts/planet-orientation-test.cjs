// Task 032: a planet's spin axis lies on the orbit normal and follows the
// camera's rotation and tilt, like the star's (task 016), on the CPU path
// (tours.js disk(), planet-art.js paint()) and ?gl=1 (planet-gl.js).
// Needs Playwright + Chromium (software WebGL: correctness, not device
// speed); without a browser it skips with a message and never fails CI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist');
let playwright;
try{playwright=require('playwright')}catch{
 console.log('Planet orientation checks skipped: Playwright is not installed here (Node-only CI).');
 return
}
(async()=>{
 let browser;
 try{browser=await playwright.chromium.launch()}catch(e){
  console.log('Planet orientation checks skipped: Chromium unavailable ('+String(e.message).split('\n')[0]+').');
  return
 }
 try{await checks(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Systems projection (observatory.js paint()): an orbit-plane point (x, y)
// goes to screen (x cos a - y sin a, b cos T) with depth b sin T, where
// b = x sin a + y cos a, a = rotation and T = tilt (0 face-on, pi/2 edge-on).
// The orbital angular momentum is then (0, -sin T, cos T) in view
// coordinates (x right, y down, z to the viewer); pitch = pi/2 - T.
const PITCHES=[0,15,30,45,60];
const BODIES=[['HD 189733 b','HD 189733'],['WASP-69 b','WASP-69']];

async function checks(browser){
 const page=await browser.newPage();
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://gaia.test/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/evidence.js"></script><script src="explorer/planet-physics.js"></script><script src="explorer/planet-art.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/planet-gl.js"></script><script src="explorer/tours.js"></script><script src="sight.js"></script><script src="explorer/rings.js"></script><script src="sightlines.js"></script><script src="geometry.js"></script><script src="explorer/space-ephemeris.js"></script><script src="explorer/space-orbits.js"></script></body>'});
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  route.fulfill({contentType:name.endsWith('.js')?'text/javascript':'application/json',body:fs.readFileSync(file)})
 });
 await page.goto('http://gaia.test/test.html?gl=1&glq=high');
 await page.evaluate(()=>Tours.ready());
 assert(await page.evaluate(()=>PlanetGL.active()),'?gl=1 enables the GPU planet path');

 // 1. Frame math: pole on the orbit normal for every pitch and rotation;
 // the spin (about body -Y) is prograde with the Systems orbital motion.
 const math=await page.evaluate(({PITCHES})=>{
  const out=[];
  for(const rotation of [0,-.36,1.9])for(const deg of PITCHES){
   const tilt=Math.PI/2-deg*Math.PI/180,m=Tours.planetFrame({rotation,tilt});
   const spin=[-m[1],-m[4],-m[7]];
   // Orbital angular momentum from two projected positions (x, y in the
   // orbit plane, counter-clockwise as Orbits.position runs).
   const ca=Math.cos(rotation),sa=Math.sin(rotation);
   const view=([x,y])=>{const b=x*sa+y*ca;return [x*ca-y*sa,b*Math.cos(tilt),b*Math.sin(tilt)]};
   const p=Tours.system('HD 189733').planets.find(q=>q.name==='HD 189733 b');
   const r0=view(Orbits.position(p,0)),r1=view(Orbits.position(p,.01));
   const v=r1.map((x,i)=>x-r0[i]),L=[r0[1]*v[2]-r0[2]*v[1],r0[2]*v[0]-r0[0]*v[2],r0[0]*v[1]-r0[1]*v[0]],n=Math.hypot(...L);
   out.push({rotation,deg,spin,expect:[0,-Math.sin(tilt),Math.cos(tilt)],along:(spin[0]*L[0]+spin[1]*L[1]+spin[2]*L[2])/n,
    screen:Math.atan2(spin[0],-spin[1])*180/Math.PI,length:Math.hypot(spin[0],spin[1])})
  }
  return out
 },{PITCHES});
 for(const f of math){
  f.spin.forEach((x,i)=>assert(Math.abs(x-f.expect[i])<1e-12,'spin axis on the orbit normal: '+JSON.stringify(f)));
  assert(f.along>1-1e-9,'prograde with the orbit: '+JSON.stringify(f));
  assert(Math.abs(f.length-Math.cos(f.deg*Math.PI/180))<1e-12,'projected pole length cos(pitch)');
 }
 const zero=math.find(f=>f.rotation===0&&f.deg===0);
 assert(Math.abs(zero.screen)<1e-9,'pitch 0, rotation 0: pole straight up on screen');
 console.log('Spin axis = orbit normal (|Δ| < 1e-12) and prograde for '+math.length+' camera poses; projected pole length = cos(pitch): '+PITCHES.map(d=>d+'° '+math.find(f=>f.rotation===0&&f.deg===d).length.toFixed(3)).join(', ')+'.');

 // 2. Rendered sweep 0 -> 60 -> 0 deg pitch, CPU and GPU, through
 // Tours.world. Pitch 0 at rotation 0 is byte-identical to no view
 // (today's frame); the image changes with pitch; the sweep reverses
 // exactly; the lit fraction follows the Systems light geometry.
 const sweep=await page.evaluate(({BODIES,PITCHES})=>{
  const N=200,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
  const shot=()=>g.getImageData(0,0,N,N).data,real=PlanetGL.active,res=[];
  for(const [name,host] of BODIES)for(const mode of ['cpu','gpu']){
   PlanetGL.active=mode==='cpu'?()=>false:real;
   const m=Tours.system(host),p=m.planets.find(q=>q.name===name);
   // A planet at orbital phase 60 deg past inferior conjunction.
   const pos=[Math.cos(-Math.PI/2+Math.PI/3)*p.a,Math.sin(-Math.PI/2+Math.PI/3)*p.a];
   const draw=(deg,withView=true)=>{
    const tilt=Math.PI/2-deg*Math.PI/180,rotation=0,ca=1,sa=0;
    const b=pos[0]*sa+pos[1]*ca,x=pos[0]*ca-pos[1]*sa,y=b*Math.cos(tilt),z=b*Math.sin(tilt);
    const light=Math.hypot(x,y,z),angle=Math.atan2(y,x),phase=light?-z/light:1;
    g.clearRect(0,0,N,N);
    Tours.world(g,p,N/2,N/2,80,.37,phase,angle,p.temp,m.star,p.a,withView?{rotation,tilt}:undefined);
    return {data:shot(),phase}
   };
   const plain=draw(0,false).data,first=draw(0);
   let same=true;for(let i=0;i<plain.length;i++)if(plain[i]!==first.data[i]){same=false;break}
   const changed=[],lit=[];
   for(const deg of PITCHES){
    const {data,phase}=draw(deg);let d=0,on=0,disk=0;
    for(let i=0;i<data.length;i+=4){
     if(data[i]!==first.data[i]||data[i+1]!==first.data[i+1]||data[i+2]!==first.data[i+2])d++;
     const x=(i/4)%N-N/2+.5,y=Math.floor(i/4/N)-N/2+.5;
     if(x*x+y*y<76*76){disk++;if(data[i]+data[i+1]+data[i+2]>60)on++}
    }
    changed.push(d);lit.push({deg,lit:on/disk,expect:(1+phase)/2})
   }
   for(const deg of [...PITCHES].reverse())draw(deg);
   const back=draw(0).data;let repeat=true;for(let i=0;i<back.length;i++)if(back[i]!==first.data[i]){repeat=false;break}
   res.push({name,mode,same,repeat,changed,lit,state:PlanetGL.status().state})
  }
  PlanetGL.active=real;return res
 },{BODIES,PITCHES});
 for(const s of sweep){
  assert(s.same,s.name+' '+s.mode+': pitch 0 is today\'s image');
  assert(s.repeat,s.name+' '+s.mode+': 0 -> 60 -> 0 sweep repeats exactly');
  assert(s.changed[0]===0&&s.changed.slice(1).every((v,i)=>v>s.changed[i]*.9)&&s.changed.at(-1)>3000,s.name+' '+s.mode+': the surface turns with pitch '+s.changed);
  for(const l of s.lit)assert(Math.abs(l.lit-l.expect)<.08,s.name+' '+s.mode+': lit fraction follows the light geometry '+JSON.stringify(l));
  if(s.mode==='gpu')assert.equal(s.state,'ready');
 }
 console.log('Pitch sweep 0-60-0° through Tours.world (CPU and GPU): pitch 0 byte-identical to the old frame; pixels changed vs pitch 0: '+sweep.map(s=>s.name+' '+s.mode+' '+s.changed.join('/')).join('; ')+'; exact repeat after the reverse sweep; lit fraction within 0.08 of (1+cos α)/2 at every pitch.');

 // 3. Looking down the pole (pitch 90): gas bands become circles about the
 // disk centre: the image correlates with itself turned 90 deg far better
 // than the edge-on view (horizontal bands) does.
 const polar=await page.evaluate(({BODIES})=>{
  const N=200,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
  const real=PlanetGL.active;PlanetGL.active=()=>false;
  try{return BODIES.map(([name,host])=>{
   const m=Tours.system(host),p=m.planets.find(q=>q.name===name);
   const spread=tilt=>{
    // Correlation of the disk with itself turned 90 deg about the centre:
    // high for circles about a centred pole, low for horizontal bands.
    g.clearRect(0,0,N,N);Tours.world(g,p,N/2,N/2,90,.37,1,0,p.temp,m.star,p.a,{rotation:0,tilt});
    const d=g.getImageData(0,0,N,N).data,I=(x,y)=>{const i=4*(y*N+x);return d[i]+d[i+1]+d[i+2]},A=[],B=[];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x-N/2+.5,v=y-N/2+.5;if(u*u+v*v<80*80){A.push(I(x,y));B.push(I(N-1-y,x))}}
    const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,ma=mean(A),mb=mean(B);
    let sab=0,saa=0,sbb=0;for(let i=0;i<A.length;i++){sab+=(A[i]-ma)*(B[i]-mb);saa+=(A[i]-ma)**2;sbb+=(B[i]-mb)**2}
    return sab/Math.sqrt(saa*sbb)
   };
   return {name,face:spread(0),edge:spread(Math.PI/2)}
  })}finally{PlanetGL.active=real}
 },{BODIES});
 for(const q of polar)assert(q.face>q.edge+.2,'pole toward the viewer gives concentric bands: '+JSON.stringify(q));
 console.log('Pole-on (pitch 90°) vs edge-on, correlation with the 90°-turned image: '+polar.map(q=>q.name+' '+q.face.toFixed(2)+' vs '+q.edge.toFixed(2)).join(', ')+' (bands circle the visible pole).');

 // 4. CPU vs GPU on tilted frames, same grid as planet-gl-test.cjs (mean
 // < 0.1, p99 <= 1 level, <= 16 flips), every branch: gas (HD 189733 b,
 // WASP-69 b, KELT-9 b ultra-hot), rocky hot spot (55 Cnc e), frost caps
 // (TRAPPIST-1 e), plain rock (HD 219134 d).
 const parity=await page.evaluate(()=>{
  const real=PlanetGL.disk,active=PlanetGL.active,n=256,out=[];
  const pixels=tile=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.drawImage(tile,0,0,n,n);return g.getImageData(0,0,n,n).data};
  for(const [name,host] of [['HD 189733 b','HD 189733'],['WASP-69 b','WASP-69'],['KELT-9 b','KELT-9'],['55 Cnc e','55 Cnc'],['TRAPPIST-1 e','TRAPPIST-1'],['HD 219134 d','HD 219134']])
   for(const [rotation,deg] of [[0,30],[-.36,50],[1.9,60],[.7,85]]){
    const m=Tours.system(host),p=m.planets.find(q=>q.name===name),frame=Tours.planetFrame({rotation,tilt:Math.PI/2-deg*Math.PI/180});
    const args=[p,120,.53,false,.62,-.4,PlanetPhysics.local(p,[p.a,0]).temp,m.star,p.a,frame];
    PlanetGL.active=()=>false;const cpu=pixels(Tours.disk(...args));
    PlanetGL.active=active;
    let used=0;PlanetGL.disk=o=>{const t=real({...o,size:n,parity:true});if(t)used++;return t};
    const tile=Tours.disk(...args);PlanetGL.disk=real;
    if(!used)return [{name,failed:PlanetGL.status()}];
    const gpu=pixels(tile);
    let sum=0,count=0,max=0,alpha=0,flips=0;const hist=new Uint32Array(256);
    for(let i=0;i<cpu.length;i+=4){
     alpha=Math.max(alpha,Math.abs(cpu[i+3]-gpu[i+3]));if(cpu[i+3]<255)continue;
     for(let c=0;c<3;c++){const d=Math.abs(cpu[i+c]-gpu[i+c]);sum+=d;count++;if(d>8)flips++;max=Math.max(max,d);hist[d]++}
    }
    let p99=0;for(let a=0,k=0;k<256;k++){a+=hist[k];if(a>=count*.99){p99=k;break}}
    out.push({name,rotation,deg,mean:sum/count,p99,max,flips,alpha})
   }
  PlanetGL.active=active;return out
 });
 for(const g of parity)assert(!g.failed&&g.mean<.1&&g.p99<=1&&g.flips<=16&&g.alpha<=1,'GPU matches CPU on a tilted frame: '+JSON.stringify(g));
 console.log('CPU vs GPU on tilted frames, '+parity.length+' renders (6 planets x 4 poses, 256 px): mean |diff| '+Math.min(...parity.map(g=>g.mean)).toFixed(3)+'-'+Math.max(...parity.map(g=>g.mean)).toFixed(3)+' levels, p99 <= '+Math.max(...parity.map(g=>g.p99))+', flips <= '+Math.max(...parity.map(g=>g.flips))+'.');

 // 5. GPU hot spot and tidal axes use the tilted pole: HD 189733 b's
 // measured 16 deg offset is a turn about the orbit normal; WASP-12 b's
 // long axis stays toward the star and its short axis on the spin pole.
 const geo=await page.evaluate(()=>{
  const res=[];
  for(const [name,host] of [['HD 189733 b','HD 189733'],['WASP-12 b','WASP-12']]){
   const m=Tours.system(host),p=m.planets.find(q=>q.name===name);
   const tilt=Math.PI/2-50*Math.PI/180,frame=Tours.planetFrame({rotation:-.36,tilt});
   // Star direction from the Systems projection of a planet at (a, 0).
   const ca=Math.cos(-.36),sa=Math.sin(-.36),b=p.a*sa,x=p.a*ca,y=b*Math.cos(tilt),z=b*Math.sin(tilt),d=Math.hypot(x,y,z);
   const u=PlanetGL.uniforms({map:{field:[],width:2,height:2,bands:0,offset:0,art:{base:1,accent:0,phase:0,blue:0}},style:{tint:[1,1,1],gas:true},t:0,body:p,phase:-z/d,light:Math.atan2(y,x),frame,host:m.star,distance:p.a});
   const L=u.light,h=u.hotspot,n=[0,-Math.sin(tilt),Math.cos(tilt)],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
   res.push({name,hotPole:dot(h,n),hotAngle:Math.acos(Math.min(1,dot(h,L)))*180/Math.PI,LdotN:dot(L,n),axes:u.axes,shape:u.shape,n})
  }
  return res
 });
 const [hd,w12]=geo;
 assert(Math.abs(hd.LdotN)<1e-9&&Math.abs(hd.hotPole)<1e-9&&Math.abs(hd.hotAngle-16)<1e-6,'HD 189733 b hot spot 16° east about the orbit normal: '+JSON.stringify(hd));
 assert(w12.shape[0]===1&&[0,1,2].every(i=>Math.abs(w12.axes[3+i]-w12.n[i])<1e-9),'WASP-12 b tidal short axis on the orbit normal: '+JSON.stringify(w12));
 console.log('GPU geometry at 40° pitch, rotation -0.36: HD 189733 b hot spot 16.0° east of the substellar point about the orbit normal; WASP-12 b tidal pole axis on the orbit normal.');
 // 6. Space and films (documentary.js) pass their camera too. Space: the
 // eye frame puts the planet axis on world +Y, exactly the star's frame.
 for(const f of ['space-orbits.js','documentary.js','observatory.js'])
  for(const line of fs.readFileSync(path.join(dist,'explorer',f),'utf8').split('\n').filter(l=>/Tours\.world\(/.test(l)))
   assert(/,\{(eye,f,r,u|rotation)[^}]*\}\);?\s*$/.test(line.trim())||/,bodyView\(eq,sub\(eye,xyz\),f,r,u\)\);$/.test(line.trim())||/\{rotation,tilt\}\)$/.test(line.trim()),f+' passes a camera view to Tours.world: '+line.trim());
 const space=await page.evaluate(()=>{
  const n=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
  return [[0,3,.2],[2,1,1],[-1,.4,-2]].map(eye=>{
   const f=n(eye.map(x=>-x)),r=n([f[2],0,-f[0]]),u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]],view={eye,f,r,u};
   const m=Tours.planetFrame(view),s=Tours.starFrame(view,0),e=n(eye);
   return {same:m.every((v,i)=>v===s[i]),toward:m[7],expect:e[1]}
  })
 });
 for(const q of space)assert(q.same&&Math.abs(q.toward-q.expect)<1e-9,'Space planet axis = world +Y under the camera: '+JSON.stringify(q));
 console.log('Space and films pass their camera to Tours.world; the Space planet frame equals the star frame (axis on world +Y) for 3 eye positions.');

 // 7. Rings (task 034). Ring systems lie in the planet's equatorial plane and
 // follow Tours.planetFrame: the projected ring normal equals the planet's
 // projected pole at every camera. Drawn through Sight.rings (unchanged) with
 // the model from Rings.systems, rasterised alone, then measured.
 const rings=await page.evaluate(({PITCHES})=>{
  const N=300,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
  const p=Tours.system('HIP 41378').planets.find(q=>q.name==='HIP 41378 f'),base=Sight.ringFor(p),out=[];
  const frames=[];
  for(const rotation of [0,-.36,1.9])for(const deg of [...PITCHES,75]){
   const tilt=Math.PI/2-deg*Math.PI/180,frame=Tours.planetFrame({rotation,tilt}),model=Rings.systems(base,frame);
   const half=front=>{
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,N,N);g.fillStyle='#fff';
    g.save();g.translate(0,0);
    // Silhouette mode paints '#070910' regardless of the gradient: any non-clear pixel is ring.
    Sight.rings(g,N/2,N/2,40,model,front,true);g.restore();
    const d=g.getImageData(0,0,N,N).data;let n=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;
    for(let i=3;i<d.length;i+=4)if(d[i]>127){const x=(i>>2)%N-N/2,y=Math.floor((i>>2)/N)-N/2;n++;sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y}
    return {n,cx:sx/n,cy:sy/n,sxx,syy,sxy}
   };
   const f=half(true),b=half(false),n=f.n+b.n;
   // Joint second moments about the planet centre (the origin of the ring).
   const mxx=(f.sxx+b.sxx)/n,myy=(f.syy+b.syy)/n,mxy=(f.sxy+b.sxy)/n;
   const tr=mxx+myy,det=mxx*myy-mxy*mxy,disc=Math.sqrt(Math.max(0,tr*tr/4-det));
   const lmax=tr/2+disc,lmin=tr/2-disc;
   // Eigenvector of the smaller moment = the minor axis of the projected ring.
   let ex=mxy,ey=lmin-mxx;if(Math.hypot(ex,ey)<1e-9){ex=1;ey=0}
   const l=Math.hypot(ex,ey);
   const spin=[-frame[1],-frame[4],-frame[7]];
   out.push({rotation,deg,minor:[ex/l,ey/l],axisRatio:Math.sqrt(lmin/lmax),spin,
    frontY:f.cy,backY:b.cy,frontX:f.cx,backX:b.cx,model:{tilt:model.tilt,angle:model.angle}})
  }
  return out
 },{PITCHES});
 for(const q of rings){
  const len=Math.hypot(q.spin[0],q.spin[1]);
  if(q.deg===0)continue;
  const cross=Math.abs(q.minor[0]*q.spin[1]-q.minor[1]*q.spin[0])/len;
  assert(cross<.03,'ring minor axis lies along the projected planet pole (|sin Δ| '+cross.toFixed(4)+'): '+JSON.stringify(q));
  const expect=Math.sin(q.deg*Math.PI/180);
  assert(Math.abs(q.axisRatio-expect)<.03*Math.max(1,expect)+.02,'ring axis ratio = pole tilt toward the viewer '+q.axisRatio.toFixed(3)+' vs '+expect.toFixed(3));
  // Pole toward the viewer (pitch > 0): the near half hangs on the side opposite the projected pole.
  assert((q.frontX-q.backX)*q.spin[0]+(q.frontY-q.backY)*q.spin[1]<0,'near half hangs opposite the projected pole: '+JSON.stringify(q));
  // (pole toward the viewer for every pitch > 0)
 }
 const sweepFlat=rings.filter(q=>q.rotation===0&&q.deg>0);
 for(const q of sweepFlat)assert(q.frontY>q.backY,'rotation 0: near half hangs below the planet when the pole tips toward the viewer: '+JSON.stringify(q));
 const flat=rings.find(q=>q.rotation===0&&q.deg===0);
 assert(flat.axisRatio<.05,'pitch 0 (edge-on): the rings are a line, ratio '+flat.axisRatio.toFixed(3));
 console.log('Rings follow the planet frame: over pitch 15-75° and rotation 0/-0.36/1.9 the projected ring normal is within 0.03 (sin) of the projected pole and minor/major = sin(pitch) (±0.03); edge-on is a line; the near half hangs on the side opposite the projected pole.');

 // 8. Space and films: the ring layer's plane is the planet's equator, i.e.
 // perpendicular to the planet frame's axis (its orbit normal, task 043), and
 // the near half is the half nearer the camera. Rasterised alone (planet and
 // star stubbed out).
 const spaceRings=await page.evaluate(()=>{
  const m=Tours.system('HIP 41378'),p=m.plotted.find(q=>q.name==='HIP 41378 f'),res=[];
  const N=Tours.world,S=Tours.sun;
  try{
   const c=document.createElement('canvas');c.width=800;c.height=600;const g=c.getContext('2d');
   const pivot=SpaceOrbits.position(p,0);
   const view=(yaw,pitch,d)=>{
    const {sin,cos}=Math;
    const f=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],r=[cos(yaw),0,-sin(yaw)],u=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)];
    return {w:800,h:600,eye:pivot.map((x,i)=>x-f[i]*d),f,r,u,scale:700,days:0,effects:false,labels:false,guides:false}
   };
   for(const [yaw,pitch] of [[.6,.5],[.6,-.5],[-1.2,.9],[2.4,.3],[0,.2]]){
    const v=view(yaw,pitch,p.radius*14);
    // Back pass: the canvas when Tours.world is called; front pass: what is added after.
    let backData,seen;
    Tours.sun=()=>{};Tours.world=(...a)=>{seen=a.at(-1);backData=g.getImageData(0,0,800,600).data};
    g.clearRect(0,0,800,600);
    SpaceOrbits.draw(g,m,{...v,selected:p.name,rings:true});
    const all=g.getImageData(0,0,800,600).data,stat=(a,b)=>{let n=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;
     for(let i=3;i<a.length;i+=4){const on=(a[i]>0)&&(!b||b[i]===0);if(!on)continue;const x=(i>>2)%800-400,y=Math.floor((i>>2)/800)-300;n++;sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y}return {n,sx,sy,sxx,syy,sxy}};
    const back=stat(backData),front=stat(all,backData),n=back.n+front.n;
    const mxx=(back.sxx+front.sxx)/n,myy=(back.syy+front.syy)/n,mxy=(back.sxy+front.sxy)/n,tr=mxx+myy,det=mxx*myy-mxy*mxy,disc=Math.sqrt(Math.max(0,tr*tr/4-det)),lmin=tr/2-disc;
    let ex=mxy,ey=lmin-mxx;const l=Math.hypot(ex,ey);ex/=l;ey/=l;
    // The planet's frame in this view: column 1 is world +Y in view coordinates.
    const frame=Tours.planetFrame(seen),pole=[frame[1],frame[4],frame[7]],eq=SpaceOrbits.equator(p),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],rel=v.eye.map((x,i)=>x-pivot[i]);
    const cam=w=>[w[0]*v.r[0]+w[1]*v.r[1]+w[2]*v.r[2],-(w[0]*v.u[0]+w[1]*v.u[1]+w[2]*v.u[2])];
    res.push({yaw,pitch,minor:[ex,ey],pole,camY:cam(eq.n),frontY:front.sy/front.n,backY:back.sy/back.n,eyeY:dot(rel,eq.n),n,
     planeDot:Math.abs(dot(eq.a,eq.n))+Math.abs(dot(eq.b,eq.n)),seenEye:seen?.eye,expectEye:[dot(rel,eq.a),dot(rel,eq.n),dot(rel,eq.b)]})
   }
  }finally{Tours.world=N;Tours.sun=S}
  return res
 });
 for(const q of spaceRings){
  assert(Math.abs(q.camY[0]-q.pole[0])<1e-9&&Math.abs(q.camY[1]-q.pole[1])<1e-9,'Space ring normal projects like the planet frame axis: '+JSON.stringify(q));
  assert(q.seenEye&&q.seenEye.every((x,i)=>Math.abs(x-q.expectEye[i])<1e-9),'Space passes the eye relative to the planet, in its own axes, to Tours.world: '+JSON.stringify([q.seenEye,q.expectEye]));
  assert(q.planeDot<1e-12,'ring plane is perpendicular to the planet axis');
  const len=Math.hypot(q.pole[0],q.pole[1]),cross=Math.abs(q.minor[0]*q.pole[1]-q.minor[1]*q.pole[0])/len;
  assert(cross<.05,'Space ring minor axis along the projected pole (|sin Δ| '+cross.toFixed(3)+') '+JSON.stringify(q));
  assert((q.frontY-q.backY)*q.eyeY>0,'camera above the plane: the near half hangs below the far half, and the reverse from below: '+JSON.stringify(q))
 }
 console.log('Space ring layer: plane = planet equator (normal to the orbit); projected normal equals the planet frame axis at '+spaceRings.length+' camera poses; minor axis along the projected pole within 0.05 (sin); near half on the camera side (above/below the plane).');

 // 8b. Task 043. Each planet in Space spins about its own orbit normal, not
 // world +Y. The normal is measured independently from two dated positions
 // (L = r x v), and the axis Tours.world draws must lie on it. Dust tails get
 // the orbital phase.
 const normals=await page.evaluate(()=>{
  const out=[],W=Tours.world,S=Tours.sun,T=PlanetPhysics.trace,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
  try{for(const [host,name] of [['kap And','kap And b'],['HD 189733','HD 189733 b'],['TRAPPIST-1','TRAPPIST-1 e'],['WASP-12','WASP-12 b'],['HIP 41378','HIP 41378 f']]){
   const m=Tours.system(host),p=m.plotted.find(q=>q.name===name),days=0,pos=SpaceOrbits.position(p,days);
   const dt=(SpaceEphemeris.info(p).period||p.period)*1e-4,later=SpaceOrbits.position(p,days+dt);
   const L=unit(cross(pos,later.map((x,i)=>x-pos[i])));
   for(const [yaw,pitch] of [[.3,.4],[2.2,-.3]]){
    const {sin,cos}=Math,f=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],r=[cos(yaw),0,-sin(yaw)],u=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)];
    const d=Math.max((p.radius||1e-4)*30,1e-3),eye=pos.map((x,i)=>x-f[i]*d);
    let seen,phase,traced;Tours.sun=()=>{};
    Tours.world=(...a)=>{if(a[1]===p){seen=a.at(-1);phase=a[6]}};
    PlanetPhysics.trace=(...a)=>{if(a[1]===p)traced=a[9]};
    const c=document.createElement('canvas');c.width=800;c.height=600;
    SpaceOrbits.draw(c.getContext('2d'),m,{w:800,h:600,eye,f,r,u,scale:700,days,selected:name,labels:false,guides:false});
    const frame=seen&&Tours.planetFrame(seen),spin=frame&&[-frame[1],-frame[4],-frame[7]];
    // Angular momentum in view coordinates (x right, y down, z to the viewer).
    const expect=[dot(L,r),-dot(L,u),-dot(L,f)];
    out.push({name,inclination:SpaceEphemeris.info(p).inclination,spin,expect,tiltFromUp:Math.acos(Math.min(1,Math.abs(L[1])))*180/Math.PI,
     phase,traced,mode:PlanetPhysics.profile(p).mode})
   }
  }}finally{Tours.world=W;Tours.sun=S;PlanetPhysics.trace=T}
  return out
 });
 for(const q of normals){
  assert(q.spin&&q.spin.every((x,i)=>Math.abs(x-q.expect[i])<1e-6),'Space spin axis on the planet\'s own orbit normal: '+JSON.stringify(q));
  if(q.mode)assert.equal(q.traced,q.phase,q.name+': the outflow gets the orbital phase');
 }
 const kap=normals.find(q=>q.name==='kap And b');
 // kap And b has no measured inclination: the drawn orbit uses the labelled illustrative 60°, so its axis leans 30°.
 assert(kap.inclination==null&&Math.abs(kap.tiltFromUp-30)<1e-6,'kap And b axis leans with its drawn orbit: '+JSON.stringify(kap));
 const known=normals.find(q=>q.name==='HD 189733 b');
 assert(known.inclination!=null&&Math.abs(known.tiltFromUp-Math.abs(90-known.inclination))<1e-6,'a measured inclination sets the lean: '+JSON.stringify(known));
 assert(normals.some(q=>q.mode),'at least one case with an outflow');
 console.log('Space spin axes lie on each orbit normal (r x v from the ephemeris): '+[...new Map(normals.map(q=>[q.name,q.name+' '+q.tiltFromUp.toFixed(1)+'° from world +Y'])).values()].join(', ')+'; outflows get the orbital phase.');

 // 9. Studio saves the "Magnetic field (model)" switch (task 034): the film's
 // own value, not the global Systems toggle, drives preview, still export and
 // saved projects; old projects have none and draw without it. Real Explorer
 // (served from dist) with a flyby of AU Mic, a star with a measured ZDI dipole.
 const http=require('node:http');
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x');let name=decodeURIComponent(url.pathname);if(name.endsWith('/'))name+='index.html';
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.statusCode=404;return res.end()}
  const ext=path.extname(file);res.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.webmanifest':'application/manifest+json'}[ext]||'application/octet-stream');
  res.end(fs.readFileSync(file))
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const studio=await browser.newPage({viewport:{width:640,height:480},reducedMotion:'reduce',acceptDownloads:true});
 const studioErrors=[];
 studio.on('pageerror',e=>studioErrors.push(String(e)));
 try{
  await studio.goto(base+'/explorer/?flyby=AU%20Mic');
  await studio.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&cinema.project(false).route,null,{timeout:30000});
  await studio.waitForTimeout(3000);
  const frame=async(at=3000)=>studio.evaluate(at=>{const s=document.getElementById('csSeek');s.value=at;s.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>r(document.getElementById('space').toDataURL('image/png')),500))},at);
  const state=()=>studio.evaluate(()=>({film:cinema.project(false).fx.Field,global:Activity.overlay}));
  const setField=want=>studio.evaluate(want=>{if(cinema.project(false).fx.Field!==want)document.getElementById('fxField').click()},want);
  const setGlobal=v=>studio.evaluate(v=>{Activity.overlay=v},v);
  assert.deepEqual(await state(),{film:false,global:false},'a new film starts with the field off');
  // Task 043: the fifth film switch is full width, not a half column, on phone, iPad and Mac widths.
  for(const [w,h] of [[390,844],[768,1024],[1024,768],[1280,800]]){
   await studio.setViewportSize({width:w,height:h});
   await studio.waitForTimeout(400);
   // Phone and portrait iPad widths keep the settings in a drawer: open it.
   if(await studio.evaluate(()=>!document.getElementById('fx').clientWidth))await studio.click('#csDrawer');
   await studio.waitForTimeout(400);
   const box=await studio.evaluate(()=>[document.getElementById('fx').clientWidth,document.getElementById('fxField').offsetWidth,getComputedStyle(document.getElementById('fx')).display]);
   assert.equal(box[2],'grid');assert(box[0]>100&&Math.abs(box[0]-box[1])<=1,'#fxField spans the row at '+w+'px: '+box)
  }
  await studio.setViewportSize({width:640,height:480});
  // Task 043: the Inspector's renderer note matches what actually draws.
  const footer=async name=>studio.evaluate(async name=>{await TargetInspector.open(name);await new Promise(r=>setTimeout(r,300));const n=[...document.querySelectorAll('#targetInspector .ev-notes .hp-note')].pop();const t=n?.textContent||'';document.getElementById('targetInspector').close();return t},name);
  // GPU planet renderer off (the default): HD 189733 b mixes outflow (both renderers) and GPU-only surface notes.
  const mixed=await footer('HD 189733 b');
  assert(/Escaping gas and dust are drawn by both renderers/.test(mixed)&&/\(\?gl=1\)/.test(mixed),'mixed footer: '+mixed);
  // GJ 436 b: outflow only, nothing is GPU-only.
  const flowOnly=await studio.evaluate(()=>PlanetGL.features(Tours.system('GJ 436').planets.find(p=>p.name==='GJ 436 b'))?.notes?.length||0);
  if(!flowOnly)assert(/^Both the CPU and the GPU renderer/.test(await footer('GJ 436 b')),'outflow-only footer');
  // The test frame must contain the star large enough for the overlay (r >= 10 px): look for a time where on/off differ.
  let at=null,off,on;
  for(const t of [1500,3000,4500,6000]){
   await setField(false);const a=await frame(t);await setField(true);const b=await frame(t);
   if(a!==b){at=t;off=a;on=b;break}
  }
  assert(at!==null,'the film frame changes when the film field switch is turned on');
  assert.deepEqual(await state(),{film:true,global:false},'the switch is saved in the film; the global toggle is untouched');
  // Repeatable at the same time and pose, on and off.
  assert.equal(await frame(at),on,'field on: the same frame twice');
  await setField(false);assert.equal(await frame(at),off,'field off: the same frame twice');
  // Whatever the global toggle says.
  await setGlobal(true);
  assert.equal(await frame(at),off,'film off, global on: the film wins (no field)');
  await setField(true);await setGlobal(false);
  assert.equal(await frame(at),on,'film on, global off: the film wins (field drawn)');
  assert.equal((await state()).global,false,'the global toggle is restored after every frame');
  await setGlobal(true);assert.equal(await frame(at),on);assert.equal((await state()).global,true);await setGlobal(false);
  // Saved project: records the switch and reopens with it.
  const saved=await studio.evaluate(()=>cinema.project(false));
  assert.equal(saved.fx.Field,true,'the project records the field switch');
  const reopen=async project=>{await studio.evaluate(p=>cinema.openProject(p),project);await studio.waitForTimeout(800);return frame(at)};
  assert.equal(await reopen(saved),on,'a project saved with the field on reopens with it');
  const offSaved=JSON.parse(JSON.stringify(saved));offSaved.fx.Field=false;
  assert.equal(await reopen(offSaved),off,'a project saved with the field off reopens without it');
  const old=JSON.parse(JSON.stringify(saved));delete old.fx.Field;
  assert.equal(await reopen(old),off,'a project from before task 034 (no field value) draws without the field');
  // Export (still PNG through the Studio export path), twice each way.
  const exportPng=async()=>{
   await studio.evaluate(()=>{document.getElementById('csOutput').click()});
   const [download]=await Promise.all([studio.waitForEvent('download',{timeout:60000}),studio.evaluate(()=>document.getElementById('csPng').click())]);
   const buf=fs.readFileSync(await download.path());
   await studio.evaluate(()=>{document.getElementById('csClose').click()});await studio.waitForTimeout(500);
   return require('node:crypto').createHash('sha256').update(buf).digest('hex')
  };
  await reopen(saved);await studio.evaluate(at=>{const s=document.getElementById('csSeek');s.value=at;s.dispatchEvent(new Event('input',{bubbles:true}))},at);await studio.waitForTimeout(500);
  const e1=await exportPng(),e2=await exportPng();
  await reopen(offSaved);await studio.evaluate(at=>{const s=document.getElementById('csSeek');s.value=at;s.dispatchEvent(new Event('input',{bubbles:true}))},at);await studio.waitForTimeout(500);
  const o1=await exportPng(),o2=await exportPng();
  assert.equal(e1,e2,'field on: the export is identical twice');
  assert.equal(o1,o2,'field off: the export is identical twice');
  assert.notEqual(e1,o1,'a film exported with the field on differs from the same film with it off');
  assert.equal((await state()).global,false);
  console.log('Studio saves the field switch: film.fx.Field recorded (default off, old projects off); preview, project reopen and PNG export draw with the film\'s value whatever the global toggle says (film off + global on = off; film on + global off = on), identical twice, and on differs from off (export sha '+e1.slice(0,8)+' vs '+o1.slice(0,8)+').')
 }finally{server.close()}
 assert.deepEqual(studioErrors,[],'no page errors in the Studio run');
 assert.deepEqual(errors,[],'no console errors');
}
