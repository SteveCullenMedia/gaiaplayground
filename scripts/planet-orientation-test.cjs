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
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/evidence.js"></script><script src="explorer/planet-physics.js"></script><script src="explorer/planet-art.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/planet-gl.js"></script><script src="explorer/tours.js"></script></body>'});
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
   assert(/,\{(eye,f,r,u|rotation)[^}]*\}\);?\s*$/.test(line.trim())||/\{rotation,tilt\}\)$/.test(line.trim()),f+' passes a camera view to Tours.world: '+line.trim());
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
 assert.deepEqual(errors,[],'no console errors');
}
