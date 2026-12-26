// Task 040: the 3D sky must not be a mirror image. Reference = real RA/Dec (ICRS J2000, SIMBAD) and the IAU Galactic
// pole; nothing here reuses the app's own matrices. Part 1 is pure Node. Part 2 drives Explorer and Playground in
// headless Chromium (behaviour and geometry, not device speed) and skips when Playwright is missing.
// Usage: node scripts/handedness-test.cjs   (GAIA_HAND_PURE=1 for part 1 only). About 10 s.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const dist=path.join(__dirname,'../dist'),read=n=>fs.readFileSync(path.join(dist,n),'utf8'),app=read('app.js');
const D=Math.PI/180,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const icrs=(ra,de)=>[Math.cos(de*D)*Math.cos(ra*D),Math.cos(de*D)*Math.sin(ra*D),Math.sin(de*D)];
// Galactic axes in ICRS from the pole (192.85948, 27.12825) and the position angle 122.93192 of the centre.
const GZ=icrs(192.85948,27.12825),node=unit(cross([0,0,1],GZ)),q=cross(GZ,node),t0=(122.93192-90)*D;
const GX=node.map((v,i)=>v*Math.cos(t0)-q[i]*Math.sin(t0)),GY=cross(GZ,GX);
const galactic=v=>[dot(v,GX),dot(v,GY),dot(v,GZ)],gal=(ra,de)=>galactic(icrs(ra,de)),equatorial=g=>[0,1,2].map(i=>g[0]*GX[i]+g[1]*GY[i]+g[2]*GZ[i]);
const ORION={Betelgeuse:[88.7929,7.4071],Rigel:[78.6345,-8.2016],Bellatrix:[81.2828,6.3497],Mintaka:[83.0017,-.2991],Alnilam:[84.0534,-1.2019],Alnitak:[85.1897,-1.9426],Saiph:[86.9391,-9.6696]};
const DIPPER={Dubhe:[165.932,61.751],Merak:[165.4603,56.3824],Phecda:[178.4577,53.6948],Megrez:[183.8565,57.0326],Alioth:[193.5073,55.9598],Mizar:[200.9814,54.9254],Alkaid:[206.8852,49.3133]};
// Compare screen points (x right, y down) with the real sky seen from inside: x right = west, y up = north, projected
// about the same centre. Returns the fit error of the true sky, that of its mirror image, and the roll of north.
function sky(refs,points,ahead){
 const c=unit(equatorial(ahead)),west=unit(cross(c,[0,0,1])),north=cross(west,c);
 const Z=refs.map(r=>{const v=icrs(...r),k=dot(v,c);return [dot(v,west)/k,dot(v,north)/k]}),S=points.map(p=>[p[0],-p[1]]);
 const fit=Z=>{
  const n=Z.length,mz=[0,1].map(i=>Z.reduce((s,z)=>s+z[i],0)/n),ms=[0,1].map(i=>S.reduce((s,z)=>s+z[i],0)/n);let a=0,b=0,w=0,total=0;
  Z.forEach((z,j)=>{const x=z[0]-mz[0],y=z[1]-mz[1],X=S[j][0]-ms[0],Y=S[j][1]-ms[1];a+=x*X+y*Y;b+=x*Y-y*X;w+=x*x+y*y;total+=X*X+Y*Y});
  a/=w;b/=w;return {error:Math.sqrt(Math.max(0,1-(a*a+b*b)*w/total)),roll:Math.atan2(b,a)}
 };
 const real=fit(Z),mirror=fit(Z.map(([x,y])=>[-x,y]));return {real:real.error,mirror:mirror.error,roll:real.roll}
}
const trueSky=(s,what)=>{assert.ok(s.real<1e-3&&s.mirror>.05,what+': must match the real sky, not its mirror image '+JSON.stringify(s))};
// HEALPix nested index -> direction (level 12), so Gaia source IDs give each packed star's ICRS position independently.
function healpix(p){
 const n=4096,face=Math.floor(p/(n*n)),r=p%(n*n);let x=0,y=0;
 for(let b=0;b<12;b++){x|=(Math.floor(r/4**b)&1)<<b;y|=(Math.floor(r/4**b/2)&1)<<b}
 const jr=[2,2,2,2,3,3,3,3,4,4,4,4][face]*n-x-y-1,jp=[1,3,5,7,0,2,4,6,1,3,5,7][face];let nr=n,z=(2*n-jr)*2/(3*n),k=(jr-n)&1;
 if(jr<n){nr=jr;z=1-nr*nr/(3*n*n);k=0}else if(jr>3*n){nr=4*n-jr;z=nr*nr/(3*n*n)-1;k=0}
 const f=(((jp*nr+x-y+1+k)/2-1)%(4*n)+4*n)%(4*n)+1,phi=(f-(k+1)*.5)*Math.PI/2/nr,s=Math.sqrt(1-z*z);return [s*Math.cos(phi),s*Math.sin(phi),z]
}
const raw=Buffer.concat([0,1].map(i=>fs.readFileSync(path.join(dist,'hyg-'+i+'.bin')))),names=JSON.parse(read('hyg.json')).names;
const row=n=>{const i=+Object.keys(names).find(k=>names[k]===n);assert.ok(i>=0,n);return [0,4,8].map(j=>raw.readFloatLE(i*36+j))};
const env=vm.createContext({W:1000,H:760,yaw:0,pitch:0,bank:0,dist:1e-9,lens:1,base:[0,0,0],document:{createElement:()=>({})}});
vm.runInContext([app.match(/^const skyMatrix=.*$/m)[0],app.match(/^const buffer=document.*$/m)[0],app.slice(app.indexOf('function proj3()'),app.indexOf('function draw3()'))].join('\n'),env);
const proj3=pose=>{Object.assign(env,{bank:0,base:[0,0,0],dist:1e-9},pose);return vm.runInContext('proj3()',env)};
const facing=g=>({yaw:Math.atan2(g[0],g[2]),pitch:Math.asin(g[1])});
async function pure(){
 // 1. What the packed axes mean.
 for(const [n,r] of [['Polaris',[37.9546,89.2641]],...Object.entries(ORION)])assert.ok(dot(unit(row(n)),icrs(...r))>Math.cos(.05*D),n+': HYG is ICRS (x to RA 0, y to RA 6h, z north)');
 const hosts=JSON.parse(read('hosts7.json'));
 for(const [n,r] of [['TRAPPIST-1',[346.6224,-5.0413]],['HD 209458',[330.795,18.8842]],['55 Cnc',[133.1492,28.3308]]])assert.ok(dot(unit(hosts.find(h=>h.name===n).p),gal(...r))>Math.cos(.05*D),n+': hosts are Galactic, x to the centre, y to l = 90, z north');
 let out;const self={postMessage:d=>{out=d}};vm.runInNewContext(read('decode.js'),{self,Blob,Response,DecompressionStream});
 const page=fs.readFileSync(path.join(dist,'local6/p0000.bin'));await self.onmessage({data:[page.buffer.slice(page.byteOffset,page.byteOffset+page.length),150000,0]});
 const off=16+32*new Uint32Array(out,0,4)[2],v=new Float32Array(out,off,150000*7),ids=new BigUint64Array(out,off+28*150000,150000);let good=0,wrong=0,seen=0;
 for(let i=0;i<150000;i+=97){const p=unit(Array.from(v.subarray(i*7,i*7+3))),g=galactic(healpix(Number(ids[i]>>35n)));seen++;if(dot(p,g)>Math.cos(.1*D))good++;if(dot([p[0],-p[1],p[2]],g)>Math.cos(.1*D))wrong++}
 assert.ok(good/seen>.98&&wrong/seen<.02,'Gaia page: positions agree with the HEALPix cell in the source ID '+[good,wrong,seen]);
 // 1b. Task 043: the Vega "From the Sun" film opens toward a well-sampled part of the 150,000-star sample, with
 // the Sun and Vega on the same pixels as the level opening (Sun left, star right).
 {
  const hyg=fs.readFileSync(path.join(dist,'hyg-0.bin')),sky7=vm.runInContext('skyMatrix',env),index=+Object.keys(names).find(k=>names[k]==='Vega');
  const at=j=>sky7.map(r=>dot(r,[0,4,8].map(n=>hyg.readFloatLE(index*36+n+j))));
  const film=vm.createContext({clamp:(x,l,h)=>Math.min(h,Math.max(x,l)),centerName:o=>o.hyg.name,StarClass:0,StarLink:{valid:()=>true,resolve:async()=>({hyg:{name:'Vega',p:at(0),v:[0,0,0]}})}});
  vm.runInContext(read('cinema.js')+';'+read('explorer/flight-story.js')+';this.FS=FlightStory',film);
  const cut=await film.FS.create({catalog:'hyg',key:index}),first=cut.keys[0],star=cut.point.p,d=Math.hypot(...star);
  const angle=Math.atan2(star[2],-star[0]),lat=Math.atan2(star[1],Math.hypot(star[0],star[2])),level={yaw:angle,pitch:0,bank:-(lat/D-10)*D};
  const view=(yaw,pitch,bank)=>proj3({yaw,pitch,bank,dist:first.distance,base:[first.x,first.y,first.z],lens:.5/(.92*Math.tan(first.fov*D/2)),W:1280,H:720});
  const flat=view(level.yaw,level.pitch,level.bank),turned=view(first.yaw*D,first.pitch*D,first.bank*D);
  for(const p of [[0,0,0],star]){const a=flat.project(p),b=turned.project(p);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6,'Sun and Vega stay put '+[a,b])}
  assert.ok(turned.project([0,0,0])[0]<turned.project(star)[0],'Sun left, star right');
  assert.ok(Math.abs(first.distance-d*1.84)<1e-9);
  // Cells of a 16x9 screen grid holding under 40 % of the mean star count.
  const sparse=c=>{const cells=new Array(144).fill(0);let n=0;for(let i=0;i<150000;i++){const [x,y]=c.project(v.subarray(i*7,i*7+3));if(x>=0&&x<1280&&y>=0&&y<720){cells[(y/80|0)*16+(x/80|0)]++;n++}}return cells.filter(k=>k<n/144*.4).length};
  // Before task 046 filled the sample, the level camera saw 46 sparse cells. Both cameras must now see a full sky.
  const before=sparse(flat),after=sparse(turned);assert.ok(before<=8&&after<=3,'Vega opening faces well-sampled sky: sparse cells '+before+' -> '+after);
  Object.assign(env,{W:1000,H:760,lens:1});
  console.log('ok   Vega opening: sparse screen cells (of 144) '+before+' level -> '+after+' turned; Sun and Vega on the same pixels, Sun left')
 }
 // 2. The camera is right-handed at any pose, bank included, and keeps its eye and aim.
 for(const yaw of [-2,.3,4])for(const pitch of [-1.2,0,.7])for(const bank of [0,.4,-1.3]){
  const c=proj3({yaw,pitch,bank,dist:7,base:[1,2,3]}),x=cross(c.f,c.u);assert.ok(Math.hypot(...x.map((v,i)=>v-c.r[i]))<1e-12,'right = look x up');
  const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];assert.ok(Math.hypot(...c.f.map((v,i)=>v-f[i]))+Math.hypot(...c.eye.map((v,i)=>v-[1,2,3][i]+7*f[i]))<1e-12)
 }
 // 3. Orion and the Big Dipper from the Sun, catalogue stars through project(), north up.
 const rot=vm.runInContext('skyMatrix',env),place=n=>rot.map(r=>dot(r,row(n)));
 for(const [name,set] of [['Orion',ORION],['Big Dipper',DIPPER]]){
  const keys=Object.keys(set).filter(n=>Object.values(names).includes(n)),stars=keys.map(place),mid=unit(stars.map(unit).reduce((a,b)=>a.map((x,i)=>x+b[i])));
  assert.ok(keys.length>=6,name);let c=proj3(facing(mid)),s=sky(keys.map(n=>set[n]),stars.map(c.project),mid);trueSky(s,name+' from the Sun');
  const roll=s.roll;c=proj3({...facing(mid),bank:roll});s=sky(keys.map(n=>set[n]),stars.map(c.project),mid);
  if(Math.abs(s.roll)>1e-3){c=proj3({...facing(mid),bank:-roll});s=sky(keys.map(n=>set[n]),stars.map(c.project),mid)}
  assert.ok(Math.abs(s.roll)<1e-3,'north up');const at=n=>c.project(place(n));
  if(name==='Orion'){const b=at('Betelgeuse'),r=at('Rigel');assert.ok(b[0]<r[0]&&b[1]<r[1],'Betelgeuse is upper left of Rigel')}
  else{const a=at('Alkaid'),d=at('Dubhe');assert.ok(a[0]<d[0]&&a[1]>d[1],'north up: the handle (Alkaid) is left of and below the bowl (Dubhe)')}
 }
 // 4. Earth's orbit from ecliptic north, in the Gaia field and in Sol's own Space frame.
 const e=23.4392911*D,ecl=v=>galactic([v[0],v[1]*Math.cos(e)-v[2]*Math.sin(e),v[1]*Math.sin(e)+v[2]*Math.cos(e)]);
 const ccw=(points,centre)=>points.every((p,i)=>{const n=points[(i+1)%points.length];return (p[0]-centre[0])*(centre[1]-n[1])-(centre[1]-p[1])*(n[0]-centre[0])>0});
 const down=ecl([0,0,-1]),c=proj3({...facing(down),dist:5}),orbit=[0,60,120,180,240,300].map(a=>c.project(ecl([Math.cos(a*D),Math.sin(a*D),0])));
 assert.ok(ccw(orbit,c.project([0,0,0])),'proj3: Earth runs counter-clockwise seen from ecliptic north');
 const sol=vm.createContext({Astronomy:require('../dist/explorer/astro.js'),location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,Promise,URLSearchParams,performance,console,setTimeout,Cinema:{key:()=>({})}});sol.window=sol;
 vm.runInContext(read('explorer/sol.js')+';'+read('explorer/sol-space.js')+';this.S=SolSpace',sol);
 const S=sol.S,film={sol:{kind:'tour',body:null,at:Date.UTC(2026,11,22)}},shot=S.shot(film.sol,.05),see=p=>{const v=p.map((x,i)=>x-shot.eye[i]);return [dot(v,shot.r)/dot(v,shot.f),-dot(v,shot.u)/dot(v,shot.f)]};
 assert.ok(shot.eye[1]>0);const earth={id:'earth'};assert.ok(ccw([0,60,120,180,240,300].map(t=>see(S.position(earth,9850+t))),see([0,0,0])),'Sol film camera: Earth runs counter-clockwise seen from the north');
 const ax=S.axes(),X=Object.entries(ax).map(([,v])=>v);assert.ok(Math.abs(dot(cross(X[0],X[1]),X[2])+1)<1e-9&&dot(X[1],ecl([0,0,1]))>1-1e-6,'Sol frame: ecliptic north is up, left-handed by design');
 // 5. The Earth view (horizon camera): its own projection already shows the true sky.
 const H=vm.runInNewContext(read('sky-math.js')+';Horizon'),date=Date.UTC(2026,11,22,5),o=H.observer(date,33.4,-112),mid=unit(Object.values(ORION).map(r=>icrs(...r)).reduce((a,b)=>a.map((x,i)=>x+b[i])));
 const [az,alt]=H.altaz(H.mul(o.eq,mid)),cam=H.camera(az,alt,1000,760,30),P=Object.values(ORION).map(r=>{const [x,y,z]=H.mul(cam.rot,H.mul(o.eq,icrs(...r)));return [x/(1+z),-y/(1+z)]});
 const h=sky(Object.values(ORION),P,galactic(mid));assert.ok(alt>10&&h.real<.02&&h.mirror>.3,'Earth view shows the true sky '+JSON.stringify(h));
 console.log('ok   Axes: HYG = ICRS, hosts and Gaia = right-handed Galactic ('+good+' of '+seen+' source-ID cells). Camera right-handed; Orion and Big Dipper true; Earth prograde; Earth view true')
}
const helpers=()=>{
 window.T={
  // A point far along the current screen centre, followed through a drag.
  far(){const c=proj3();return c.eye.map((v,i)=>v+c.f[i]*1e5)},
  at(p){return proj3().project(p)},
  // An empty spot on the canvas, away from every panel.
  spot(el){for(const fx of [.5,.42,.58,.35,.65])for(const fy of [.5,.4,.6,.3,.7]){const x=innerWidth*fx,y=innerHeight*fy;if([[0,0],[90,40],[-90,-40]].every(([a,b])=>document.elementFromPoint(x+a,y+b)===el))return [x,y]}throw Error('no free spot')}
 }
};
async function browserPart(){
 let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP handedness browser part: Playwright is not available');return}
 const port=await new Promise(r=>{const s=require('node:net').createServer().listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>r(port))})}),srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dist],{stdio:'ignore'}),base='http://127.0.0.1:'+port;
 await new Promise(r=>setTimeout(r,800));let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP handedness browser part: '+e.message.split('\n')[0]);srv.kill();return}
 const NOW=+process.env.GAIA_HAND_NOW||Date.UTC(2026,11,26,9);
 const errors=[],open=async(url,seed)=>{
  const c=await browser.newContext({viewport:{width:1100,height:800},reducedMotion:'reduce',serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(url+' '+e.message));if(seed)await p.addInitScript(([k,v])=>localStorage.setItem(k,v),seed);
  // The planets open at today's positions and the camera follows one: every run starts at the same moment (task 076).
  await p.addInitScript(at=>{const Real=Date,from=Real.now(),now=()=>at+Real.now()-from;window.Date=class extends Real{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}}},NOW);
  await p.goto(base+url);await p.evaluate(helpers);return p
 };
 const loaded=p=>p.waitForFunction(()=>typeof starCount!=='undefined'&&!previewStars&&requested===tier&&starCount>0);
 // Drag right and down: the far sky must follow the finger.
 const drag=async(p,sel,what)=>{
  const [x,y]=await p.evaluate(s=>T.spot(s?document.querySelector(s):cv),sel),far=await p.evaluate(()=>T.far()),from=await p.evaluate(f=>T.at(f),far);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y+12,{steps:3});await p.mouse.move(x+70,y+30,{steps:4});await p.mouse.up();
  const to=await p.evaluate(f=>T.at(f),far);assert.ok(to[0]>from[0]+15&&to[1]>from[1]+5,what+': the sky follows a drag '+[from,to]);
 };
 const keys=async(p,what)=>{for(const [k,axis,sign] of [['d','r',1],['a','r',-1]]){
  const a=await p.evaluate(()=>proj3());await p.keyboard.press(k);const b=await p.evaluate(()=>proj3());
  assert.ok(sign*dot(b.eye.map((v,i)=>v-a.eye[i]),a[axis])>0,what+': key '+k)}
  // W flies toward what is centred on screen, S away from it.
  for(const [k,sign] of [['w',-1],['s',1]]){
   const far=await p.evaluate(()=>T.far()),a=await p.evaluate(()=>proj3().eye);await p.keyboard.press(k);const b=await p.evaluate(()=>proj3().eye),away=e=>Math.hypot(...far.map((v,i)=>v-e[i]));
   assert.ok(sign*(away(b)-away(a))>0,what+': key '+k+' '+[away(a),away(b)])}};
 // Click a catalogue star where project() draws it. The same click, by CPU and by GPU, must select it and not its mirror.
 const picking=async(p,what)=>{
  const target=await p.evaluate(()=>{base=[0,0,0];yaw=.9;pitch=.2;dist=30;bank=0;dirty=true;const c=proj3();let best=null;
   for(let i=0;i<starCount;i+=7){const s=c.project(xyz(i));if(s[0]<innerWidth*.3||s[0]>innerWidth*.7||s[1]<innerHeight*.3||s[1]>innerHeight*.7||Math.abs(s[0]-W/2)<60)continue;
    if(document.elementFromPoint(s[0],s[1])!==cv)continue;const d=Math.hypot(...xyz(i).map((v,j)=>v-c.eye[j]));if(!best||d<best.d)best={i,s,d}}
   const gpu=pickGpu(best.s[0],best.s[1],6)?.index,m=c.project(xyz(gpu));return {...best,gpu:Math.hypot(m[0]-best.s[0],m[1]-best.s[1])}});
  assert.ok(target.gpu<7,what+': GPU pick is under the pointer');await p.mouse.click(target.s[0],target.s[1]);
  const hit=await p.evaluate(()=>picked&&proj3().project(centerAt(picked)));assert.ok(hit&&Math.hypot(hit[0]-target.s[0],hit[1]-target.s[1])<17,what+': a click selects the star under it '+[target.s,hit]);
  await p.evaluate(()=>clearPick())
 };
 const playground=async()=>{
  const p=await open('/');await p.click('#local');await loaded(p);await p.evaluate(()=>{intro=0;pop()});await p.waitForTimeout(300);
  await drag(p,null,'Playground');await keys(p,'Playground');await picking(p,'Playground');
  await p.click('#launchStudio');await p.waitForFunction(()=>cinema.active);await p.evaluate(()=>document.getElementById('csFree')?.click());await drag(p,'#csStage','Playground Studio');await p.close()
 };
 const explorer=async()=>{
  const p=await open('/explorer/?constellation=Orion');await loaded(p);await p.waitForFunction(()=>Asterisms.save()?.pattern==='Orion');await p.evaluate(()=>document.getElementById('msSun').click());await p.waitForTimeout(200);
  // The rendered canvas itself: "From Sun" draws a marker at every projected star. Then the Sky view, through its own reticle.
  const pts=await p.evaluate(g=>{const c=proj3();return {p:g.map(v=>c.project(v.map(x=>x*200))),f:c.f}},Object.values(ORION).map(r=>gal(...r)));trueSky(sky(Object.values(ORION),pts.p,pts.f),'Explorer From Sun');
  const drawn=await p.evaluate(()=>{const seen=[],arc=ctx.arc;ctx.arc=function(x,y,r,...a){if(r===6)seen.push([x,y]);return arc.call(this,x,y,r,...a)};dirty=true;draw();delete ctx.arc;return seen});
  assert.ok(drawn.length>=7&&pts.p.every(a=>drawn.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<3)),'constellation markers are drawn at the true positions');
  await drag(p,null,'Explorer Space');await keys(p,'Explorer Space');await p.evaluate(()=>Asterisms.clear());await picking(p,'Explorer Space');
  const lb=Object.values(ORION).map(r=>{const g=gal(...r);return [Math.atan2(g[1],g[0])/D,Math.asin(g[2])/D]});
  const flat=await p.evaluate(lb=>{change(0);lon=lb[1][0];lat=lb[1][1];roll=0;fov=40;const seen=[],old=reticle;reticle=(x,y)=>seen.push([x,y]);for(const l of lb){picked={hyg:{name:'x'},skyLink:l};drawSky()}reticle=old;picked=null;return seen},lb);
  const s=sky(Object.values(ORION),flat,gal(...ORION.Rigel));assert.ok(s.real<.2&&s.mirror>.4,'Sky map shows the true sky '+JSON.stringify(s));await p.close()
 };
 // Inside a system: the orbit frame and the star field must share one camera, and prograde stays prograde.
 const systems=async()=>{
  const p=await open('/explorer/?space=HD%20209458%20b');await loaded(p);await p.waitForFunction(()=>SpaceFlight.host&&!SpaceFlight.camera().state.motion);
  await p.evaluate(()=>{const real=proj3,draw=SpaceOrbits.draw;window.L={};proj3=()=>{const c=real();L.calls?.push(c);return c};
   SpaceOrbits.draw=(c,m,v)=>{L.view=v;L.hits=draw(c,m,v);return L.hits};window.shoot=()=>{L.calls=[];dirty=true;draw3();const calls=L.calls;L.calls=null;return {calls,view:{...L.view},host:center?.host?.p||null}}});
  // The far point is in Galactic axes here, so follow it through the field camera.
  const field=async()=>{const s=await p.evaluate(()=>{const s=SpaceFlight.camera().state;s.field=null;return shoot()});return {gal:s.calls[1],loc:s.view,host:s.host}};
  const agree=(s,what)=>{
   const f=unit(s.host),r=unit([f[1],-f[0],0]),u=cross(r,f),k=s.loc.scale,AU=648000/Math.PI;  // right on the sky = falling Galactic longitude
   for(const P of [[1,0,0],[0,1,0],[.3,-.4,2],[-2,1,1]].map(v=>v.map(x=>x*.02))){
    // Directions in each camera's own axes, not tangents: a test point can fall almost side-on (the planet, and so
    // the camera, move with the time of day), where a tangent magnifies rounding a hundred thousand times. At the
    // middle of the screen this is the same half pixel; it also tells a point ahead from one behind.
    const seen=(v,c)=>unit([dot(v,c.r),dot(v,c.u),dot(v,c.f)]);
    const l=P.map((x,i)=>x-s.loc.eye[i]),a=seen(l,s.loc);
    const g=s.host.map((x,i)=>x-s.gal.eye[i]+(P[0]*r[i]+P[1]*u[i]+P[2]*f[i])/AU),b=seen(g,s.gal);
    assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))*k<.5,what+': planets and background stars share one camera '+[a,b])
   }
   assert.ok(dot(cross(s.gal.f,s.gal.u),s.gal.r)>1-1e-9)
  };
  let s=await field();agree(s,'overview');const before=s.gal,[x,y]=await p.evaluate(()=>T.spot(cv));
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y+10,{steps:3});await p.mouse.move(x+70,y+30,{steps:4});await p.mouse.up();
  s=await field();agree(s,'after a drag');const v=before.f;assert.ok(dot(v,s.gal.r)>.02&&dot(v,s.gal.u)<-.01,'in a system the sky follows a drag');
  await p.evaluate(()=>SpaceFlight.camera().state.act('earth'));await p.waitForFunction(()=>!SpaceFlight.camera().state.motion);s=await field();agree(s,'seen from Earth');
  assert.ok(dot(s.gal.f,unit(s.host))>1-1e-6&&s.gal.u[2]>0,'Align looks along the sightline, Galactic north up');
  // The film backdrop turns an orbit-frame shot into the same star-field camera, and a recorded take replays the live view.
  const film=await p.evaluate(()=>{const v=L.view,out={};SpaceFlight.backdrop({f:v.f,r:v.r,eye:v.eye,alpha:1},center.host,()=>{const c=proj3();out.f=c.f;out.r=c.r;out.u=c.u;out.eye=add(c.eye,c.f,dist)});return out});
  for(const k of ['f','r','u'])assert.ok(dot(film[k],s.gal[k])>1-1e-9,'film backdrop shares the star-field camera: '+k);
  await p.evaluate(()=>{SpaceFlight.camera().state.act('overview');SpaceFlight.camera().state.act('free');yaw+=.7;pitch=.2;SpaceFlight.camera().state.act('rate',1);if(!SpaceFlight.camera().state.playing)SpaceFlight.camera().state.act('play');FlightDirector.menu();document.querySelector('#cameraRoll .primary').click()});
  // Record for 0.7 s, and on a loaded machine for as long as three samples take (one per 0.12 s at most, task 074).
  await p.evaluate(()=>{const from=performance.now(),capture=FlightDirector.capture;let last=from;L.samples=0;
   FlightDirector.capture=(...a)=>{capture(...a);const now=performance.now();if(now-last>125){last=now;L.samples++}L.enough=L.samples>2&&now-from>700}});
  await p.waitForFunction(()=>L.enough);const take=await p.evaluate(()=>{FlightDirector.finish();shoot();const c=JSON.parse(localStorage['gaia.space.roll.1']).at(-1),m=SpaceFlight.camera().state.model;return {c,f:L.view.f,eye:L.view.eye,re:[0,1].map(u=>FlightDirector.replay(m,c,u))}});
  assert.ok(take.c.frames.length>2,'the take has '+take.c.frames.length+' samples');for(const q of take.re){const f=[Math.sin(q.a)*Math.cos(q.b),Math.sin(q.b),Math.cos(q.a)*Math.cos(q.b)];assert.ok(dot(f,take.f)>1-1e-9&&Math.hypot(...q.eye.map((v,i)=>v-take.eye[i]))<1e-9,'a recorded take replays the live view, first frame included')}
  // A view saved before task 040 keeps its picture of the system; new ones round-trip.
  const old=await p.evaluate(async()=>{SpaceFlight.camera().state.act('overview');SpaceFlight.camera().state.act('play');const a=Explorer.snapshot();a.yaw=.8;a.pitch=.3;a.localSystem.distance*=.8;a.localSystem.offset=[0,0,0];
   const shot=async v=>{SpaceFlight.leave();await Explorer.go('space',Journeys.validate(structuredClone(v)));shoot();return {eye:L.view.eye,yaw}};
   const fresh=await shot(a),legacy=structuredClone(a);delete legacy.localSystem.righthanded;return {fresh,old:await shot(legacy),d:a.localSystem.distance}});
  const eye=y=>[-Math.sin(y)*Math.cos(.3),-Math.sin(.3),-Math.cos(y)*Math.cos(.3)].map(q=>q*old.d);
  const near=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))<1e-9;assert.ok(near(old.old.eye,eye(.8)),'old system bookmark: same place as when it was saved');assert.ok(near(old.fresh.eye,eye(-.8))&&old.fresh.yaw===.8,'new system bookmark round-trips');await p.close()
 };
 const solar=async()=>{
  const p=await open('/explorer/?space=Solar%20System&maps=0');await p.waitForFunction(()=>window.SpaceFlight?.host==='Solar System'&&SolSpace.stars()&&!SpaceFlight.camera().state.motion);
  const r=await p.evaluate(()=>{const s=SpaceFlight.camera().state,draw=SpaceOrbits.draw,out=[];let view;SpaceOrbits.draw=(c,m,v)=>{view=v;return draw(c,m,v)};s.playing=false;s.days=9850;
   for(let i=0;i<6;i++){s.days+=60;draw3();const q=SolSpace.position({id:'earth'},s.days).map((v,j)=>v-view.eye[j]),d=(a,b)=>a.reduce((t,v,j)=>t+v*b[j],0),z=d(q,view.f),o=view.eye.map(v=>-v),oz=d(o,view.f);out.push([d(q,view.r)/z-d(o,view.r)/oz,d(q,view.u)/z-d(o,view.u)/oz])}
   return {out,view:{f:view.f,r:view.r,u:view.u,eye:view.eye},stars:SolSpace.stars().map(s=>s.d)}});
  assert.ok(r.view.eye[1]>0&&r.out.every((a,i)=>{const b=r.out[(i+1)%6];return a[0]*b[1]-a[1]*b[0]>0}),'Sol Space view: Earth runs counter-clockwise seen from the north');
  // Its own naked-eye sky: find Orion's stars among the drawn directions, then project them with the drawing camera.
  const e=23.4392911*D,loc=Object.values(ORION).map(a=>{const v=icrs(...a);return [v[0],v[2]*Math.cos(e)-v[1]*Math.sin(e),v[1]*Math.cos(e)+v[2]*Math.sin(e)]});
  const found=loc.map(v=>r.stars.reduce((a,b)=>dot(a,v)>dot(b,v)?a:b));found.forEach((d,i)=>assert.ok(dot(unit(d),loc[i])>Math.cos(.1*D),'Sol sky has star '+i));
  const mid=unit(found.reduce((a,b)=>a.map((v,i)=>v+b[i]))),h=Math.hypot(mid[0],mid[2]),R=[mid[2]/h,0,-mid[0]/h],U=[-mid[0]*mid[1]/h,h,-mid[2]*mid[1]/h];   // the camera form Space hands to Sol (right x up = forward)
  assert.ok(dot(cross(r.view.r,r.view.u),r.view.f)>1-1e-9&&dot(cross(R,U),mid)>1-1e-9);
  const eq=[mid[0],mid[2]*Math.cos(e)-mid[1]*Math.sin(e),mid[2]*Math.sin(e)+mid[1]*Math.cos(e)];trueSky(sky(Object.values(ORION),found.map(d=>[dot(d,R)/dot(d,mid),-dot(d,U)/dot(d,mid)]),galactic(eq)),'Sol Space sky');await p.close()
 };
 // A Studio project saved before the fix: same eye and aim, true sky, repeatable to the pixel.
 const project={id:-1,name:'Old flight',caption:'',info:'Personal sequence',duration:20,portrait:false,color:0,light:1,size:1,hosts:false,trails:false,
  keys:[{t:0,yaw:10,pitch:5,distance:30,x:0,y:0,z:0,fov:55,bank:0,year:0},{t:.5,yaw:60,pitch:9,distance:12,x:1,y:0,z:0,fov:50,bank:20,year:0},{t:1,yaw:120,pitch:12,distance:8,x:1,y:1,z:0,fov:48,bank:0,year:0}]};
 const replay=async()=>{
  const p=await open('/explorer/?studio=1',['gaia.explorer.cut.1',JSON.stringify(project)]);await loaded(p);await p.waitForFunction(()=>cinema.active);
  await p.click('#csMineTab');await p.click('#csMine');await p.waitForFunction(()=>cinema.project(false).name==='Old flight');await p.evaluate(()=>document.fonts.ready);
  const r=await p.evaluate(async()=>{
   const shot=t=>{const s=document.getElementById('csSeek');s.value=t*10000;s.oninput({target:s});gestureUntil=0;for(let i=0;i<3;i++){dirty=true;cinema.tick(performance.now())}
    const c=document.createElement('canvas');c.width=480;c.height=270;const x=c.getContext('2d',{willReadFrequently:true});stillShot=true;try{dirty=true;cinema.tick(performance.now())}finally{stillShot=false}x.drawImage(cv,0,0,480,270);
    const d=new Uint32Array(x.getImageData(0,0,480,270).data.buffer);let h=2166136261;for(const v of d)h=Math.imul(h^v,16777619)>>>0;return {h,...proj3(),project:0}};
   await new Promise(r=>setTimeout(r,300));const a=shot(.5),b=shot(.9),c=shot(.5);return {a,b,c,keys:cinema.project(false).keys.map(k=>[k.yaw,k.pitch,k.distance,k.x,k.y,k.z,k.bank])}});
  return {p,r}
 };
 const saved=async()=>{
  const [one,two]=await Promise.all([replay(),replay()]),{a,b,c,keys:k}=one.r;assert.deepEqual(k,project.keys.map(k=>[k.yaw,k.pitch,k.distance,k.x,k.y,k.z,k.bank]),'keyframes are untouched');
  const y=60*D,q=9*D,f=[Math.sin(y)*Math.cos(q),Math.sin(q),Math.cos(y)*Math.cos(q)];assert.ok(Math.hypot(...a.f.map((v,i)=>v-f[i]))+Math.hypot(...a.eye.map((v,i)=>v-[1,0,0][i]+12*f[i]))<1e-9,'same eye and aim as saved');
  // The old camera had right = -this one and the same up, so the new frame is the old one mirrored left to right.
  const R=[Math.cos(y),0,-Math.sin(y)],U=[-Math.sin(y)*Math.sin(q),Math.cos(q),-Math.cos(y)*Math.sin(q)],C=Math.cos(20*D),S=Math.sin(20*D);
  assert.ok(Math.hypot(...a.r.map((v,i)=>v+R[i]*C+U[i]*S))+Math.hypot(...a.u.map((v,i)=>v-U[i]*C+R[i]*S))<1e-9,'exact mirror of the old frame, roll included');
  assert.equal(a.h,c.h,'same frame after seeking away');assert.notEqual(a.h,b.h);assert.equal(a.h,two.r.a.h,'same frame in a second page load');assert.equal(b.h,two.r.b.h);
  await one.p.evaluate(()=>{const s=document.getElementById('csSeek');s.value=0;s.oninput({target:s});document.getElementById('csFree').click()});await drag(one.p,'#csStage','Explorer Studio');await Promise.all([one.p.close(),two.p.close()])
 };
 const parts={playground,explorer,systems,solar,saved};
 try{
  const done=await Promise.allSettled(Object.values(parts).map(f=>f()));
  done.forEach((d,i)=>{if(d.status==='rejected'){console.error('FAIL '+Object.keys(parts)[i],d.reason);process.exitCode=1}else console.log('ok   Browser: '+Object.keys(parts)[i])});
  assert.deepEqual(errors,[])
 }finally{await browser.close();srv.kill()}
}
(async()=>{await pure();if(!process.env.GAIA_HAND_PURE)await browserPart();if(!process.exitCode)console.log('HANDEDNESS_OK')})().catch(e=>{console.error(e);process.exitCode=1});
