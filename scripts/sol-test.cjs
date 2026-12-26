// Sol (task 035): ephemeris positions equal astro.js, IAU poles and rotation match the NASA fact sheet,
// the compare overlay is at the exact AU scale, measured ring radii, and the name resolver.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const A=require('../dist/explorer/astro.js');
const ctx={Astronomy:A,location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,URLSearchParams,performance};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('explorer/sol.js'),ctx);
const Sol=ctx.Sol,AU=149597870.7,D=Math.PI/180;

// 1. Positions for three dates are astro.js HelioVector rotated EQJ -> ecliptic J2000, plane = [x, -y, z].
const R=A.Rotation_EQJ_ECL();
for(const iso of ['2026-12-21T04:00:00Z','2000-01-01T12:00:00Z','2051-07-04T18:30:00Z']){
 Sol.epoch=Date.parse(iso);
 const m=Sol.model();
 for(const p of m.planets){
  const v=A.HelioVector(p.name,A.MakeTime(new Date(iso))),e=A.RotateVector(R,v),q=Sol.position(p,0);
  assert.ok(Math.abs(q[0]-e.x)<1e-12&&Math.abs(q[1]+e.y)<1e-12&&Math.abs(q[2]-e.z)<1e-12,p.name+' '+iso);
  // 10 days later through the time argument as well
  const v2=A.RotateVector(R,A.HelioVector(p.name,A.MakeTime(new Date(Date.parse(iso)+10*864e5)))),q2=Sol.position(p,10);
  assert.ok(Math.hypot(q2[0]-v2.x,q2[1]+v2.y,q2[2]-v2.z)<1e-12,p.name+' +10 d')
 }
 // Moon is geocentric GeoMoon added to Earth.
 const moon=m.moons.find(x=>x.id==='moon'),earth=Sol.position(m.planets[2],0),g=A.RotateVector(R,A.GeoMoon(A.MakeTime(new Date(iso)))),mq=Sol.position(moon,0);
 assert.ok(Math.hypot(mq[0]-earth[0]-g.x,mq[1]-earth[1]+g.y,mq[2]-earth[2]-g.z)<1e-12,'Moon '+iso)
}
Sol.epoch=Date.parse('2026-12-21T04:00:00Z');

// 2. Spin axes: the IAU pole against the ephemeris orbit normal gives the fact sheet obliquity; W rates give the
// fact sheet sidereal periods and their sign (Venus, Uranus, Pluto retrograde).
for(const [id,b] of Object.entries(Sol.BODY)){
 const tilt=Sol.obliquity(id,0);
 assert.ok(Math.abs(tilt-b.obl)<.5,id+' obliquity '+tilt.toFixed(2)+' vs fact sheet '+b.obl);
 const hours=360/Math.abs(b.pole[5])*24;
 // Neptune: the IAU 2015 W rate (541.1397757 deg/d) gives 15.966 h; the fact sheet's 16.11 h is the Voyager 2 radio
 // period. The two sources differ by 0.9 %; Sol renders with the IAU rate and the card shows both.
 assert.ok(Math.abs(hours-Math.abs(b.rot))/Math.abs(b.rot)<(id==='neptune'?.01:1e-3),id+' rotation '+hours+' vs '+b.rot);
 // Retrograde in the fact sheet (negative period) exactly when the IAU pole gives an obliquity above 90 deg.
 assert.equal(b.rot<0,tilt>90,id+' spin sense');
 const F=Sol.frame(id,0),dot=(a,c)=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2];
 assert.ok(Math.abs(dot(F.N,F.N)-1)<1e-12&&Math.abs(dot(F.M,F.M)-1)<1e-12&&Math.abs(dot(F.N,F.M))<1e-12,id+' frame orthonormal')
}
assert.ok(Math.abs(Sol.obliquity('uranus',0)-97.77)<.5&&Math.abs(Sol.obliquity('venus',0)-177.36)<.5);

// 3. Compare overlay: Sol's orbits drawn at exactly a(AU) x scale, face-on and tilted.
for(const tilt of [0,.88]){
 const s=37.5,segs=[],c={save(){},restore(){},setLineDash(){},beginPath(){segs.push([])},stroke(){},fillText(){},moveTo(x,y){segs.at(-1).push([x,y])},lineTo(x,y){segs.at(-1).push([x,y])}};
 const xy=([x,y])=>[x*s,y*s*Math.cos(tilt),y*Math.sin(tilt)];
 const drawn=Sol.overlay(c,xy,s);
 assert.equal(JSON.stringify(drawn.map(d=>d.id)),JSON.stringify(['mercury','venus','earth','mars','jupiter']));
 drawn.forEach((d,k)=>{
  assert.equal(d.a,Sol.BODY[d.id].dist*1e6/AU);assert.equal(d.px,d.a*s);
  const widest=Math.max(...segs[k].map(([x])=>Math.abs(x)));
  assert.ok(Math.abs(widest-d.a*s)<1e-9,d.id+' radius '+widest+' vs '+d.a*s)
 })
}

// 3b. Task 075: zoomed in around an exoplanet host, only the dashes on the canvas are handed over (Safari walks them all).
{
 const W=2624,H=1958;
 const run=(s,centre,clip,tilt=.88)=>{
  const runs=[];let x0,y0,now=null;
  const c={lineDashOffset:0,save(){},restore(){},fillText(){},setLineDash(d){this.dash=d},beginPath(){now={pts:[],length:0}},
   moveTo(x,y){now.pts.push([x,y]);x0=x;y0=y},lineTo(x,y){now.pts.push([x,y]);now.length+=Math.hypot(x-x0,y-y0);x0=x;y0=y},stroke(){runs.push({...now,dash:this.dash,offset:this.lineDashOffset})}};
  if(clip){c.canvas={width:W,height:H};c.getTransform=()=>({a:2,b:0,c:0,d:2,e:0,f:0})}
  Sol.overlay(c,([x,y])=>[W/4+s*(x-centre[0]),H/4+s*(y-centre[1])*Math.cos(tilt),0],s);
  return runs
 };
 const dashes=runs=>runs.reduce((n,r)=>n+r.length/7,0),au=id=>Sol.BODY[id].dist*1e6/AU;
 // Close to the host, at an AU scale where the Sun would fill the screen and at ten times that: nothing is on screen.
 for(const s of [1e5,1e6]){
  assert.ok(dashes(run(s,[0,0],false))>1e5,'the whole circles are hundreds of thousands of dashes');
  assert.equal(run(s,[0,0],true).length,0,'no orbit is on screen, so none is stroked')
 }
 // Looking at Earth's circle where it crosses the screen: one short piece, on the canvas, with the dashes in place.
 const s=1e6,centre=[au('earth'),0],cut=run(s,centre,true),whole=run(s,centre,false),line=whole[2].pts;
 assert.equal(cut.length,2,'the two segments that meet at angle 0, as one or two pieces');
 assert.ok(dashes(cut)<(W+H)/7,'dashes on screen '+dashes(cut));
 for(const r of cut){
  assert.deepEqual([...r.dash],[3,4]);
  for(const [x,y] of r.pts)assert.ok(x>=-17&&x<=W/2+17&&y>=-17&&y<=H/2+17,'on the canvas '+[x,y])
 }
 // The dash phase of each piece is that of its first point on the whole line (length along the line, modulo 7).
 const along=([x,y])=>{let at=0;for(let j=1;j<line.length;j++){
   const [ax,ay]=line[j-1],[bx,by]=line[j],d=Math.hypot(bx-ax,by-ay),t=((x-ax)*(bx-ax)+(y-ay)*(by-ay))/(d*d);
   if(t>=-1e-9&&t<=1+1e-9&&Math.hypot(ax+(bx-ax)*t-x,ay+(by-ay)*t-y)<1e-3)return at+d*t;
   at+=d
  }return null};
 for(const r of cut){const a=along(r.pts[0]);assert.ok(a!=null,'the piece lies on the whole line');
  const off=Math.abs(a%7-r.offset);assert.ok(Math.min(off,7-off)<1e-3,'dash phase '+r.offset+' vs '+a%7)}
 // At a scale where every circle is on the canvas, the very same lines as before.
 assert.deepEqual(JSON.stringify(run(8,[0,0],true)),JSON.stringify(run(8,[0,0],false)))
}

// 4. Without the measured profile (task 049) the drawn fallback: Saturn's rings at the NSSDCA radii: C from 74,658 km, Cassini Division 117,507-122,340 km thin, A to 136,780 km,
// empty between the A ring and the F ring.
const z=[0,0,0],eq=Sol.BODY.saturn.eq,at=km=>Sol.ringAt('saturn',km/eq,eq,1e-6,z)?z[0]:0;
assert.equal(at(74000),0);assert.ok(at(80000)>=.05&&at(80000)<=.35);assert.ok(at(105000)>=.4);
assert.ok(at(120000)<=.1);assert.ok(at(130000)>=.4&&at(130000)<=1);assert.equal(at(138500),0);assert.equal(at(150000),0);

// 5. Names: Sun, Sol, Solar System and planets resolve to Sol; catalog names do not.

// 4b. The measured ring profile (task 049): Cassini UVIS optical depth. Gaps and edges come from the data; published
// places: NSSDCA ring fact sheet (inner edges) and, where the sheet is rounded or off, the data's own archive bins.
{
 const c2={...ctx,atob,Float64Array,Uint8Array};c2.window=c2;vm.createContext(c2);
 vm.runInContext(read('explorer/sol/saturn-rings.js'),c2);vm.runInContext(read('explorer/sol.js'),c2);
 c2.Sol.epoch=Sol.epoch;
 const S=c2.Sol,o=[0,0,0],tau=(km,wide=10)=>S.ringAt('saturn',km/eq,eq,wide/eq,o)?o[0]:0;
 // First radius after `from` where the optical depth crosses `level`, upwards or downwards.
 const cross=(from,to,level,up)=>{for(let km=from;km<to;km+=5)if(tau(km)>level===up)return km;return NaN};
 const near=(got,want,tol,name)=>assert.ok(Math.abs(got-want)<=tol,name+' at '+got+' km, published '+want+' +- '+tol);
 near(cross(74400,75000,.02,true),74658,170,'C inner edge (gradual)');near(cross(91500,92500,.5,true),91975,40,'B inner edge');
 near(cross(117000,117700,.3,false),117507,40,'B outer edge (Cassini Division starts)');
 // The sheet puts the A ring's inner edge at 122,340 km; the occultation has it 295 km further in. The data is drawn.
 near(cross(121500,122500,.3,true),122340,300,'A inner edge (Cassini Division ends)');near(cross(121500,122500,.3,true),122045,15,'A inner edge as measured');
 near(cross(133000,133500,.3,false),133410,30,'Encke inner edge');near(cross(133500,134000,.3,true),133745,15,'Encke outer edge');
 near(cross(136400,136520,.3,false),136487,15,'Keeler inner edge');near(cross(136500,136600,.3,true)-cross(136400,136520,.3,false),40,20,'Keeler width');
 near(cross(136600,137000,.3,false),136780,20,'A outer edge');
 const mean=(a,b)=>{let n=0,t=0;for(let km=a;km<b;km+=10,n++)t+=tau(km);return t/n};
 const C=mean(75000,91000),B=mean(92500,117000),CD=mean(117700,121900),A2=mean(122500,133000);
 assert.ok(CD>.05&&CD<.2&&CD<A2&&C<A2&&A2<B&&C>.05&&C<.2&&A2>.4&&A2<1&&B>2.5,'mean optical depths C '+C.toFixed(2)+' B '+B.toFixed(2)+' Division '+CD.toFixed(2)+' A '+A2.toFixed(2));
 assert.ok(tau(133585)<.01&&tau(138000)<.005&&tau(140205)>.1&&tau(74000)===0&&tau(150000)===0,'empty Encke gap and Roche division, F ring core, nothing outside');
 // Transparency never leaves 0..1 and never grows with a longer path through the rings; a coarse pixel averages it.
 for(let km=74400;km<140690;km+=70){
  const t=tau(km);assert.ok(t>=0&&t<14,'tau '+t+' at '+km);
  let last=1;for(const mu of [1,.7,.4,.2,.05]){const T=Math.exp(-t/mu);assert.ok(T<=last+1e-12&&T>=0);last=T}
 }
 const wide=tau(136508,400);assert.ok(wide>.3&&wide<tau(136400),'a 400 km pixel over the Keeler gap is a little clearer, not empty: '+wide);
 assert.match(S.RINGS.saturn.note,/measured by Cassini.*modelled/);assert.equal(S.RINGS.saturn.measured,true);
 const card=S.facts({id:'saturn',name:'Saturn'},0),links=S.sources({id:'saturn',name:'Saturn'}).map(l=>l.url+' '+l.label).join(' ');
 assert.ok(card.some(([k,v])=>k==='Ring credit'&&/Cassini UVIS.*PIA11142.*PIA08389.*Public domain/.test(v)),'ring credit in the card');
 assert.match(links,/pds-rings\.seti\.org.*UVIS_HSP_2008_231_BETCEN_I.*10\.1088\/0004-6256\/140\/6\/1569.*PIA11142.*PIA08389/);
 assert.match(S.caption({id:'saturn',name:'Saturn'}),/Cassini/);assert.equal(S.RINGS.uranus.measured,undefined);
 assert.equal(JSON.stringify(S.facts({id:'uranus',name:'Uranus'},0)),JSON.stringify(Sol.facts({id:'uranus',name:'Uranus'},0)))
}
for(const n of ['Sun','sol','Solar System','  solar system ','Earth','saturn','Pluto','Io'])assert.ok(Sol.match(n),n);
for(const n of ['TRAPPIST-1','WASP-12 b','Kepler-22'])assert.equal(Sol.match(n),null,n);
assert.equal(Sol.match('Earth').planet,'Earth');
// Task 042: 'Sun' names the Sun itself (?system=Sun selects it); 'Sol' and 'Solar System' stay the whole system.
assert.equal(Sol.match('Sun').planet,'Sun');assert.equal(Sol.match('the sun').planet,'Sun');
for(const n of ['Sol','Solar System','solar'])assert.equal(Sol.match(n).planet,null,n);

// Task 042: each drawn orbit closes and passes through its body (one fact-sheet period misses by 4 % of a for Neptune).
{
 const days0=0,loop=(p,d)=>{const pts=[],c={beginPath(){},stroke(){},setLineDash(){},moveTo(x,y){pts.push([x,y])},lineTo(x,y){pts.push([x,y])}};
  let k=0;Sol.path(c,p,q=>{const out=[q[0],q[1],1];pts.push([q[0],q[1],q[2]]);k++;return out},0,true,false,d);return pts.filter(q=>q.length===3)};
 for(const p of Sol.model().planets){
  Sol.epoch=Sol.epoch;const pts=loop(p,days0),gap=Math.hypot(...pts[0].map((v,i)=>v-pts.at(-1)[i])),at=Sol.position(p,days0);
  assert.equal(pts.length,241,p.name);assert.ok(gap<1e-12,p.name+' orbit break of '+gap+' AU');
  assert.ok(Math.hypot(...pts[120].map((v,i)=>v-at[i]))<1e-12,p.name+' is on its own orbit line');
  // The middle half is the ephemeris as computed; only the far side absorbs the mismatch.
  for(const j of [60,90,150,180])assert.ok(Math.hypot(...pts[j].map((v,i)=>v-Sol.position(p,days0+p.period*(j/240-.5))[i]))<1e-12,p.name+' sample '+j)
 }
}

// Task 074: near a planet the orbits are billions of pixels long, and Safari pays for every dash, on screen or not
// (0.5 to 6 s a frame on a Mac). Only the part on the canvas may be handed over, with its dashes where they were.
{
 const W=2624,H=1958,pluto=Sol.model().planets.at(-1),at=Sol.position(pluto,0);assert.ok(pluto.dwarf);
 const run=(s,centre,clip)=>{
  const runs=[];let x0,y0,now=null;
  const c={lineDashOffset:0,beginPath(){now={length:0,far:0,starts:[]}},moveTo(x,y){now.starts.push([x,y,this.lineDashOffset]);x0=x;y0=y;now.far=Math.max(now.far,Math.abs(x),Math.abs(y))},
   lineTo(x,y){now.length+=Math.hypot(x-x0,y-y0);x0=x;y0=y;now.far=Math.max(now.far,Math.abs(x),Math.abs(y))},setLineDash(d){this.dash=d},stroke(){runs.push({...now,dash:this.dash,offset:this.lineDashOffset})}};
  if(clip){c.canvas={width:W,height:H};c.getTransform=()=>({a:2,b:0,c:0,d:2,e:0,f:0})}
  for(const front of [false,true])Sol.path(c,pluto,q=>[W/4+s*(q[0]-centre[0]),H/4+s*(q[1]-centre[1]),1],0,front,false,0);
  return runs
 };
 // Followed Earth, at the scale where it fills a quarter of the screen and at ten times that.
 for(const s of [5.6e6,5.6e7]){
  const whole=run(s,Sol.position({id:'earth'},0),false),cut=run(s,Sol.position({id:'earth'},0),true);
  assert.ok(whole.reduce((n,r)=>n+r.length,0)/9>1e7,'the whole line is tens of millions of dashes long');
  assert.equal(cut.length,0,'Pluto\'s orbit is far off screen: nothing is handed over')
 }
 // Followed Pluto: its line crosses the screen; the piece is short, on the canvas, and starts at the right dash.
 const s=3e5,whole=run(s,at,false),cut=run(s,at,true),length=cut.reduce((n,r)=>n+r.length,0);
 assert.ok(length>H/4&&length<2*(W+H),'piece on screen '+length);assert.ok(Math.max(...cut.map(r=>r.far))<=W/2+17);
 assert.ok(whole[0].length>1e7);
 for(const r of cut){assert.deepEqual([...r.dash],[4,5]);assert.ok(r.offset>=0&&r.offset<9)}
 // At a scale where all of it is on the canvas, the very same line as before.
 assert.deepEqual(JSON.stringify(run(8,[0,0,0],true)),JSON.stringify(run(8,[0,0,0],false)))
}

// 6. The model has the shape Systems expects, with measured radii and the Earth at 1 R_earth (equatorial).
const m=Sol.model();
assert.equal(m.planets.length,9);assert.equal(m.planets[2].r,1);assert.ok(m.planets.at(-1).dwarf);
assert.ok(Math.abs(m.planets[4].radius*AU-71492)<1e-6);assert.ok(m.extent>30&&m.extent<31);
// 7. The Sun (task 038). Pole and W as printed for BODY10 in NAIF pck00011.tpc (read 2026-12-22), 7.25 deg to the
// ecliptic (NSSDCA Sun fact sheet), and the sub-Earth point against JPL Horizons quantity 14 (IAU_SUN, geocentric).
assert.equal(JSON.stringify(Sol.SUN.pole),JSON.stringify([286.13,0,63.87,0,84.176,14.18440]));
assert.equal(Sol.SUN.obl,7.25);assert.ok(Math.abs(Sol.sunTilt()-7.25)<.01,'solar tilt '+Sol.sunTilt());
const wrap=x=>((x+180)%360+360)%360-180;
for(const [iso,L0,B0] of [['2026-12-21T04:00:00Z',304.241539,-1.648871],['2015-07-01T00:00:00Z',183.118602,2.816980],['2000-01-01T12:00:00Z',1.433190,-3.013791]]){
 Sol.epoch=Date.parse(iso);const q=Sol.subEarth(0);
 assert.ok(Math.abs(wrap(q.L0-L0))<.05&&Math.abs(q.B0-B0)<.02,'sub-Earth '+iso+' '+q.L0+' '+q.B0)
}
Sol.epoch=Date.parse('2026-12-21T04:00:00Z');
// The view given to the unchanged star renderer: its real starFrame must put the IAU north pole and every Carrington
// longitude where the Systems camera sees them, whatever phase its activity clock has reached.
{
 const g={Math,console,performance,Float32Array,document:{createElement:()=>({getContext:()=>({})}),addEventListener(){}},matchMedia:()=>({matches:false,addEventListener(){}}),location:{search:''},URLSearchParams};
 g.window=g;g.globalThis=g;vm.createContext(g);
 vm.runInContext("const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));\n"+['orbits.js','explorer/planet-physics.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n')+'\n;globalThis.T=Tours',g);
 const dot=(a,c)=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const view of [{rotation:0,tilt:0},{rotation:-.7,tilt:.9},{rotation:2.1,tilt:1.45}])for(const days of [0,6.3])for(const turn of [0,.31,7.77]){
  const cam=Sol.camera(view),F=Sol.frame('sun',days),E=cross(F.N,F.M),m=g.T.starFrame(Sol.sunView(view,days,turn),0);
  const at=(x,y,z)=>[0,3,6].map(k=>m[k]*x+m[k+1]*y+m[k+2]*z),near=(got,v,label)=>{const want=[dot(v,cam.R),dot(v,cam.Dn),dot(v,cam.V)];assert.ok(Math.hypot(...got.map((q,k)=>q-want[k]))<1e-9,label+' '+got+' vs '+want)};
  near(at(0,-1,0),F.N,'solar north pole');
  // A surface point drawn at body longitude (texture longitude - turn) is Carrington longitude phi = -(texture longitude).
  for(const phi of [0,40,200]){const l=-phi*D-turn*2*Math.PI,c=Math.cos(phi*D),q=Math.sin(phi*D);near(at(Math.sin(l),0,Math.cos(l)),F.M.map((x,k)=>x*c+E[k]*q),'Carrington longitude '+phi)}
 }
 // Seen from Earth the surface moves from solar east to west: along +(N x r).
 const F0=Sol.frame('sun',0),F1=Sol.frame('sun',1);
 assert.ok(Math.abs(Math.atan2(dot(cross(F0.M,F1.M),F0.N),dot(F0.M,F1.M))/D-14.1844)<1e-3,'Carrington rate');
}

// 8. Saturn's major moons (task 038): NSSDCA radii and albedos, JPL SSD mean elements, IAU rotation = orbital period.
const TABLE={mimas:[[208,197,191],'0.6',186000,.942422],enceladus:[[257,251,248],'1.0',238400,1.370218],tethys:[[538,528,526],'0.8',295000,1.887802],dione:[[563,561,560],'0.7',377700,2.736916],
 rhea:[[765,763,762],'0.7',527200,4.517503],titan:[[2575,2575,2575],'0.22',1221900,15.945448],iapetus:[[746,746,712],'0.05 / 0.5',3561700,79.331002]};
for(const [id,[rad,alb,a,P]] of Object.entries(TABLE)){
 const b=Sol.MOON[id];
 assert.equal(JSON.stringify(b.rad),JSON.stringify(rad),id+' radii');assert.equal(b.alb,alb);assert.equal(b.el[0],a);assert.equal(b.el[3],P);
 assert.ok(Math.abs(b.fit[1]-P)<1e-5,id+' fitted period');assert.ok(Math.abs(360/b.pole[5]-P)/P<1e-5,id+' synchronous '+360/b.pole[5]);
 assert.equal(Sol.match(id).planet,b.name);
}
// Positions against JPL Horizons (SAT441, 500@699, ecliptic J2000, km) at 12:00 TDB, within each moon's stated error.
const HZ={'2026-12-21':{mimas:[-178363,-43490,42075],enceladus:[20559,208669,-111303],tethys:[202869,181449,-113052],dione:[197939,275729,-163440],rhea:[339505,341961,-213036],titan:[466540,976480,-549883],iapetus:[528541,-3457493,688384]},
 '2010-06-15':{mimas:[181543,28172,-37940],enceladus:[-53690,206867,-103149],tethys:[-165201,224068,-96467],dione:[231121,-271982,119993],rhea:[-267264,-392549,229024],titan:[501348,-984982,458863],iapetus:[-530894,-3434163,912132]}};
for(const [day,rows] of Object.entries(HZ)){
 const want=Math.round((Date.parse(day+'T12:00:00Z')-Date.UTC(2000,0,1,12))/864e5);
 Sol.epoch=Date.parse(day+'T12:00:00Z');Sol.epoch+=(want-A.MakeTime(new Date(Sol.epoch)).tt)*864e5;   // 12:00 TT
 for(const [id,v] of Object.entries(rows)){
  const q=Sol.meanElements(id,0).map(x=>x*AU),l=Math.hypot(...q),d=Math.hypot(...v),ang=Math.acos(Math.min(1,(q[0]*v[0]+q[1]*v[1]+q[2]*v[2])/l/d))/D;
  assert.ok(ang<Sol.MOON[id].err,id+' '+day+' off by '+ang.toFixed(2)+' deg');assert.ok(Math.abs(l/d-1)<.01,id+' distance '+l/d);
  // Tidally locked: the IAU prime meridian faces Saturn (to the libration and mean-element error).
  const M=Sol.frame(id,0).M,face=Math.acos(-(q[0]*M[0]+q[1]*M[1]+q[2]*M[2])/l)/D;
  assert.ok(face<12,id+' prime meridian '+face.toFixed(1)+' deg from Saturn');
  // Systems uses the same vector, added to Saturn.
  const s=Sol.helio('saturn',0),h=Sol.helio(id,0);assert.ok(Math.hypot(...h.map((x,k)=>(x-s[k])*AU-q[k]))<1,id+' heliocentric')
 }
}
Sol.epoch=Date.parse('2026-12-21T04:00:00Z');
// 8b. Charon and Triton (task 060): JPL Horizons vectors (PLU060 about Pluto, NEP098 about Neptune, ecliptic J2000, km,
// 12:00 TT), read 2026-12-26. Both are synchronous; Triton goes round backwards.
const OUTER={'2000-01-01':{charon:[-6837.7,-14480.6,-11298.6],triton:[-205696.5,124061.5,261000.8]},'2026-12-26':{charon:[-12140,-15085.8,-3025.7],triton:[-44857.4,241986.9,255445.1]},
 '2051-07-04':{charon:[-12443.8,-4518.9,14449.4],triton:[-139553.1,176191.3,274421.7]}};
for(const [day,rows] of Object.entries(OUTER)){
 const want=Math.round((Date.parse(day+'T12:00:00Z')-Date.UTC(2000,0,1,12))/864e5);
 Sol.epoch=Date.parse(day+'T12:00:00Z');Sol.epoch+=(want-A.MakeTime(new Date(Sol.epoch)).tt)*864e5;
 for(const [id,v] of Object.entries(rows)){
  const q=Sol.meanElements(id,0).map(x=>x*AU),l=Math.hypot(...q),d=Math.hypot(...v),ang=Math.acos(Math.min(1,(q[0]*v[0]+q[1]*v[1]+q[2]*v[2])/l/d))/D;
  assert.ok(ang<Sol.MOON[id].err,id+' '+day+' off by '+ang.toFixed(3)+' deg');assert.ok(Math.abs(l/d-1)<.001,id+' distance '+l/d);
  const M=Sol.frame(id,0).M,face=Math.acos(Math.max(-1,-(q[0]*M[0]+q[1]*M[1]+q[2]*M[2])/l))/D;
  assert.ok(face<3,id+' prime meridian '+face.toFixed(2)+' deg from its planet');
  const s=Sol.helio(Sol.MOON[id].parent,0),h=Sol.helio(id,0);assert.ok(Math.hypot(...h.map((x,k)=>(x-s[k])*AU-q[k]))<1,id+' heliocentric')
 }
}
for(const [id,name,parent,R] of [['charon','Charon','pluto',606],['triton','Triton','neptune',1353.4]]){
 const b=Sol.MOON[id];assert.equal(b.parent,parent);assert.equal(b.eq,R);assert.equal(Sol.match(name).planet,name);
 assert.ok(Math.abs(360/Math.abs(b.pole[5])-b.el[3])/b.el[3]<1e-4,id+' synchronous');
 assert.match(Sol.caption({id}),/circular orbit fitted to JPL Horizons/);
 assert.ok(Sol.facts({id},0).some(([k,v])=>k==='Mass'&&/10²¹ kg/.test(v)));
 assert.ok(Sol.sources({id}).some(x=>x.url.includes(id==='charon'?'pluto':'neptuniansat')));
}
Sol.epoch=Date.parse('2026-12-21T04:00:00Z');
// Titan: haze scale height 45 km (Doose et al. 2016); the card says approximation and illustration.
assert.ok(Math.abs(Sol.MOON.titan.atmo[3]*2575-45)<1e-9);
assert.ok(/mean-element approximation/.test(Sol.caption({id:'titan'}))&&/no surface map/.test(Sol.caption({id:'titan'}))&&/illustrative/i.test(Sol.caption({star:true})));
assert.ok(Sol.facts({id:'titan'},0).length>8&&Sol.facts({star:true},0).some(([k,v])=>/Nov 2026/.test(k)&&/67\.0/.test(v)));
// 9. Renderer regressions (found by task 039), on a stub canvas. The haze hugs the oblate limb: no white caps between
// it and the equatorial circle. A map's alpha is not water: no ocean glint on Mars.
{
 const canvas=()=>{const cv={width:0,height:0,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>{cv.px=i.data},drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).map((_,k)=>k%4===3?255:128)})})};return cv};
 const c={getTransform:()=>({a:1}),drawImage(){},beginPath(){},arc(){},fill(){}};
 // Loaded as a plain function, not in a vm context: per-pixel code there is about 100x slower, and this file shares one
 // event loop with the other suites (a 20 s block tripped studio-mux-test's 15 s encoder stall limit).
 const document={createElement:canvas,readyState:'complete'};
 const load=SolMaps=>{const w={};Function('window','document','Astronomy','location','SolMaps',read('explorer/sol.js'))(w,document,A,{search:''},SolMaps);w.Sol.epoch=Date.parse('2026-12-21T04:00:00Z');return w.Sol};
 const plain=load(undefined);
 const facing=id=>{const e=Sol.helio(id,0);return {rotation:Math.atan2(-e[0],e[1]),tilt:1.45}};   // seen from about the Sun
 for(const id of ['jupiter','saturn']){
  const cv=plain.draw(c,{id},0,0,60,facing(id),0),n=cv.width;let white=0,lit=0;   // only just inside the equatorial circle: Saturn's sunlit rings are white too
  for(let k=0;k<n*n;k++){const [r,g,b]=[cv.px[4*k],cv.px[4*k+1],cv.px[4*k+2]];const rho=Math.hypot(k%n+.5-n/2,Math.floor(k/n)+.5-n/2)/60;if(rho>.88&&rho<1&&r>250&&g>250&&b>240)white++;if(r>60)lit++}
  assert.ok(lit>.3*Math.PI*60*60&&white<.005*lit,id+' white limb pixels '+white+' of '+lit)
 }
 const mapped=load({has:()=>true,layers:()=>['color'],credit:()=>'test',get:async()=>({width:64,height:32})});
 (async()=>{
  mapped.draw(c,{id:'mars'},0,0,60,facing('mars'),0);await new Promise(r=>setTimeout(r,20));
  assert.equal(mapped.surface('mars').kind,'map');
  const cv=mapped.draw(c,{id:'mars'},0,0,60,facing('mars'),0),n=cv.width,at=x=>cv.px[4*((n>>1)*n+Math.round(n/2+x*n))];
  const disc=[-.2,-.1,-.05,0,.05,.1,.2].map(at);
  assert.ok(Math.max(...disc)-Math.min(...disc)<12,'flat grey Mars map has a glint: '+disc);
  console.log('sol-test render OK: no white polar caps, no glint from a map alpha')
 })().catch(e=>{console.error(e);process.exit(1)})
}
console.log('sol-test OK: positions = astro.js on 3 dates, poles/rotation match fact sheet, overlay scale exact, ring radii, names, solar pole/rotation vs pck and Horizons, Saturn moons vs tables and Horizons');
