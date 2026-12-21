// Task 023: the star's spin axis sits on the orbit normal of its reference planet in Space and
// Systems, and is turned by the archive's measured projected spin-orbit angle λ where one exists.
// Node, no browser. Uses the shipped data files; HostParams is loaded the way the app loads it.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const document={addEventListener(){},createElement(){return {getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})}}};
const fetchStub=async url=>({ok:true,status:200,json:async()=>JSON.parse(read(url.replace(/^\//,'')))});
const src=['sightlines.js','geometry.js','photometry.js','orbits.js','sight.js','explorer/stellar-class.js','explorer/host-params.js','explorer/star-gl.js','explorer/tours.js','explorer/space-ephemeris.js'].map(read).join('\n');
const [T,E,H,G,SC]=Function('document','get','clamp','fetch',src+';return [Tours,SpaceEphemeris,HostParams,StarGL,StellarClass]')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)),fetchStub);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
const deg=Math.PI/180,angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(a),unit(b)))))/deg;
// Orientation of v about the line of sight on the Earth-facing picture (X right, Y up): +1 counterclockwise.
const turn=(a,b)=>Math.sign(a[0]*b[1]-a[1]*b[0]);
const sky=v=>[v[0],v[1]];
// Body +Y of a Space frame in world coordinates, for a camera with a tangent basis (front view: r=X, u=Y, n=-Z).
const front={eye:[0,0,-4],f:[0,0,1],r:[1,0,0],u:[0,1,0]};
const bodyY=m=>{const x=front.r,y=front.u,n=[0,0,-1];return [0,1,2].map(i=>m[1]*x[i]-m[4]*y[i]+m[7]*n[i])};
(async()=>{
 await T.ready();
 // ---- Unmeasured: kap And has no λ. Space axis on the ephemeris orbit normal (30° from world +Y, since
 // the inclination is unknown and the ephemeris draws it at an illustrative 60°). Same caption in both views.
 const kap=T.system('kap And');
 assert.equal(H.applied('planets'),false);
 let s=T.spinOf(kap.star),lead=kap.plotted[0];
 assert(s&&!s.lambda&&s.planet===lead.name);
 const a0=E.ellipse(lead,0),a1=E.ellipse(lead,Math.PI/2),N=unit(cross(a0,a1));
 assert(s.istar&&s.istar.v===SC.inclination('kap And').v,'kap And: measured i★ reaches spinOf');
 // i★ = angle between the angular momentum (−pole) and the line of sight toward us (world −Z).
 assert(Math.abs(angle(s.world.pole.map(x=>-x),[0,0,-1])-30.1)<1e-9,'kap And: pole tilt toward us is i★ = 30.1°');
 // Direction on the sky follows the projected orbit normal (λ unmeasured).
 assert(Math.abs(angle([-s.world.pole[0],-s.world.pole[1],0],[N[0],N[1],0]))<1e-9,'kap And: sky direction from the orbit normal');
 // Without i★ the axis is the ephemeris orbit normal (30° from world +Y, illustrative 60° orbit), as in task 023.
 const noI=T.spinOf({name:'kap And (no i★)'},{...kap});   // own model object: spinOf caches per model
 assert(!noI.istar&&angle(noI.world.pole,N.map(x=>-x))<1e-9,'Unmeasured i★: Space spin axis is the ephemeris orbit normal (prograde)');
 assert(Math.abs(angle(noI.world.pole,[0,1,0])-30)<1e-6,'30° from world +Y for kap And b (illustrative inclination)');
 assert(Math.abs(angle(bodyY(T.starFrame(front,0,s.world.pole)),s.world.pole))<1e-9,'Space frame body +Y is the pole');
 assert(Math.abs(angle(bodyY(T.starFrame(front,0)),[0,1,0]))<1e-9,'Without a pole the old world +Y axis is unchanged');
 // Prograde: surface longitude decreases with time, so body -Y is the angular velocity; it must match the planet's.
 const p0=E.position(lead,1000),p1=E.position(lead,1000+lead.period*.01),L=cross(p0,p1.map((x,i)=>x-p0[i]));
 assert(dot(unit(L),noI.world.pole)<-Math.cos(1*deg),'Angular velocity (−pole) along the planet angular momentum');
 assert(dot(unit(L),s.world.pole)<0,'kap And with i★: still prograde');
 // Systems: body +Y (pole) → orbital −Z. In the plane the axis is exactly the plane normal.
 assert(Math.abs(angle(noI.plane.pole,[0,0,-1]))<1e-9,'Systems unmeasured axis along the plane normal');
 // Same i★ tilt from the observer in Systems as in Space: the angle between pole and orbit normal agrees.
 assert(Math.abs(angle(s.plane.pole,[0,0,-1])-angle(s.world.pole,N.map(x=>-x)))<1e-9,'kap And: same pole–orbit angle in Systems and Space');
 for(const [a,b] of [[0,0],[-.36,.88],[1.3,-.4],[2,1.5]]){
  const m=T.starFrame({rotation:a,tilt:b},0,noI.plane.pole),m0=T.starFrame({rotation:a,tilt:b},0);
  assert(m.every((v,i)=>Math.abs(v-m0[i])<1e-12),'Aligned pole reproduces the 016 Systems frame');
 }
 let note=T.spinNote(kap.star);
 // Task 029: kap And has a measured i★ (Jones et al. 2016) but no λ: the caption states i★ only.
 assert.equal(note.text,'i★ = 30.1 +3.1 −4.8° measured (Jones et al. 2016).');
 assert(/direction on the sky is assumed/.test(note.detail),'kap And: sky direction labelled assumed');
 // ---- Measured: load the planets file exactly as the app does, wait for the idle apply.
 await H.ready('planets');
 for(let i=0;i<200&&!H.applied('planets');i++)await new Promise(r=>setTimeout(r,5));
 assert(H.applied('planets'));
 assert.equal(T.spinNote(kap.star).text,'i★ = 30.1 +3.1 −4.8° measured (Jones et al. 2016).','No λ after the file applies; i★ kept');
 const file=JSON.parse(read('explorer/host-params-planets.json'));
 const rows=[];
 for(const [host,planet] of [['WASP-33','WASP-33 b'],['KELT-9','KELT-9 b'],['HAT-P-7','HAT-P-7 b'],['HD 189733','HD 189733 b']]){
  const m=T.system(host),q=m.plotted.find(p=>p.name===planet),sp=T.spinOf(m.star);
  const archive=file.planets[planet].po;
  assert(Array.isArray(archive),planet+' has a packed λ');
  const o=H.obliquity(planet);
  assert.equal(o.lambda,archive[0],planet+': HostParams carries the archive value');
  assert(sp.lambda&&sp.lambda.v===archive[0]&&sp.planet===planet,planet+': axis uses the archive λ');
  assert(sp.lambda.ref&&/^https?:/.test(sp.lambda.ref.url),planet+': reference link');
  const text=T.spinNote(m.star).text;
  assert(/^λ = .*° measured \(.+\)/.test(text),planet+': caption "'+text+'"');
  assert(text.includes(sp.lambda.ref.label),'caption names the reference');
  assert(!/ψ|true obliquity/i.test(text),'ψ is never shown');
  // Geometry on the Earth-facing sky: angle between the projected axis and the projected orbit normal is |λ|
  // (mod 180° folding), with F&W's sense (see tours.js): λ clockwise for a counterclockwise orbit.
  const b0=E.ellipse(q,0),b1=E.ellipse(q,Math.PI/2),Nq=unit(cross(b0,b1)),S=sp.world.pole.map(x=>-x);
  const Sp=sky(S),Np=sky(Nq);
  const shown=Math.atan2(Np[0]*Sp[1]-Np[1]*Sp[0],Np[0]*Sp[0]+Np[1]*Sp[1])/deg;   // counterclockwise on screen
  const q0=E.position(q,1000),q1=E.position(q,1000+q.period*.002),orbit=turn(sky(q0),sky(q1).map((x,i)=>x-sky(q0)[i]));
  // orbit +1 (counterclockwise on screen): clockwise λ ⇒ counterclockwise angle −λ; clockwise orbit: +λ.
  const want=-orbit*archive[0],fold=x=>((x+180)%360+360)%360-180;
  assert(Math.abs(fold(shown-want))<1e-6,planet+': projected axis at λ from the projected orbit normal; shown '+shown.toFixed(3)+' want '+fold(want).toFixed(3));
  // The same tilt in Systems: angle between axis and plane normal equals the Space one.
  assert(Math.abs(angle(sp.world.pole,Nq.map(x=>-x))-angle(sp.plane.pole,[0,0,-1]))<1e-9,planet+': same tilt from the orbit normal in both views');
  rows.push([planet,archive[0],+angle(sp.world.pole,Nq.map(x=>-x)).toFixed(2)])
 }
 // Reference planet and caption are deterministic.
 assert.equal(T.spinOf(T.system('KELT-9').star),T.spinOf(T.system('KELT-9').star));
 // Aligned system: HD 189733 b λ is consistent with 0 (|λ| < 1°), so the axis is within a degree of the orbit normal.
 assert(rows.find(r=>r[0]==='HD 189733 b')[2]<1,'HD 189733 b: aligned within 1°');
 // KELT-9 b is near-polar on the sky: the projected axis is ~perpendicular to the projected orbit normal.
 const kelt=rows.find(r=>r[0]==='KELT-9 b');assert(kelt[2]>80&&kelt[2]<95,'KELT-9 b near polar');
 // The measured frame differs from the aligned one in the frame the star is drawn with.
 const k9=T.spinOf(T.system('KELT-9').star);
 assert(angle(bodyY(T.starFrame(front,0,k9.world.pole)),bodyY(T.starFrame(front,0)))>10);
 // Both views take their caption from Tours.spinNote (one text source).
 for(const f of ['explorer/observatory.js','explorer/space-hud.js'])assert(/Tours\.spinNote\(/.test(read(f)),f+' shows the spin caption');
 // ---- Task 026: one λ source. The GPU star draws on the caller's frame (no second λ table), so ?gl=1 and the
 // CPU path put the pole on the same axis. StarGL.classes is the uniform builder the GPU path uses.
 assert(!/lambda/.test(read('explorer/stellar-class.js')),'StellarClass carries no λ table');
 assert(!('orient' in G),'StarGL has no orient() of its own');
 for(const [host,planet] of [['KELT-9','KELT-9 b'],['WASP-189','WASP-189 b'],['WASP-33','WASP-33 b'],['TRAPPIST-1','TRAPPIST-1 b']]){
  const m=T.system(host),sp=T.spinOf(m.star);
  assert(sp?.lambda&&sp.planet===planet&&sp.lambda.v===H.obliquity(planet).lambda,planet+': axis from the HostParams λ ('+sp?.lambda?.v+')');
  for(const view of [front,{rotation:.7,tilt:-.3}]){
   const frame=T.starFrame(view,0,view.eye?sp.world.pole:sp.plane.pole);
   const u=G.classes({body:m.star,frame,t:0,temp:m.star.temp});
   assert(u.frame.every((v,i)=>Math.abs(v-frame[i])<1e-12),host+': GPU frame equals the CPU frame ('+(view.eye?'Space':'Systems')+')');
  }
  rows.push([planet,H.obliquity(planet).lambda,+angle(sp.world.pole,unit(cross(E.ellipse(m.plotted.find(p=>p.name===planet),0),E.ellipse(m.plotted.find(p=>p.name===planet),Math.PI/2))).map(x=>-x)).toFixed(2)])
 }
 // ---- Task 029: measured i★ sets the pole's tilt toward us; λ keeps its direction on the sky. Published true
 // obliquity ψ is an independent check of the sign conventions (ψ from the drawn pole and drawn orbit normal).
 for(const [host,planet,psi,up,down] of [['KELT-9','KELT-9 b',87,10,11],['WASP-189','WASP-189 b',85.4,4.3,4.3]]){
  const m=T.system(host),q=m.plotted.find(p=>p.name===planet),sp=T.spinOf(m.star),I=SC.inclination(host);
  assert(I&&sp.istar===I&&sp.lambda,host+': i★ and λ both reach spinOf');
  const Nq=unit(cross(E.ellipse(q,0),E.ellipse(q,Math.PI/2))),S=sp.world.pole.map(x=>-x),los=[0,0,-1];
  const want=dot(Nq,los)<0?180-I.v:I.v;
  assert(Math.abs(angle(S,los)-want)<1e-9,host+': pole tilt from the line of sight is i★ ('+want+'°)');
  const drawn=angle(S,Nq);
  assert(drawn>psi-down&&drawn<psi+up,host+': drawn ψ '+drawn.toFixed(2)+'° within the published '+psi+' +'+up+' −'+down+'°');
  assert(Math.abs(angle(sp.plane.pole,[0,0,-1])-drawn)<1e-9,host+': same ψ in Systems');
  const n=T.spinNote(m.star);
  assert(n.text.startsWith('λ = ')&&n.text.includes(' i★ = '+H.fmt({v:I.v,up:I.up,down:I.down})+'° measured ('+I.cite+').'),host+': caption "'+n.text+'"');
  assert(/Full 3D pole/.test(n.detail)&&n.istarRef.url==='https://doi.org/'+I.doi,host+': detail and i★ reference');
  // GPU: the Roche shape's inclination is the same number (one source).
  assert.equal(SC.RAPID[host].shape.incl,I.v,host+': Roche shape uses the same i★');
  rows.push([planet+' (i★ '+I.v+'°)',H.obliquity(planet).lambda,+drawn.toFixed(2)])
 }
 // No i★ published: the line-of-sight component stays the orbit's (task 026 behaviour), never invented.
 for(const host of ['WASP-33','HD 189733','HAT-P-7','TRAPPIST-1']){
  assert(!SC.inclination(host),host+': no i★ in the table');
  const m=T.system(host),sp=T.spinOf(m.star),q=m.plotted.find(p=>p.name===sp.planet);
  const Nq=unit(cross(E.ellipse(q,0),E.ellipse(q,Math.PI/2)));
  assert(!sp.istar&&Math.abs(angle(sp.world.pole.map(x=>-x),[0,0,-1])-angle(Nq,[0,0,-1]))<1e-9,host+': tilt toward us follows the orbit');
  assert(!/i★/.test(T.spinNote(m.star).text),host+': no i★ in the caption')
 }
 // ---- Task 026: measured rotation period drives the visible spin; overlays share photosphere.spin.
 await H.ready('hosts');
 for(let i=0;i<200&&!H.applied('hosts');i++)await new Promise(r=>setTimeout(r,5));
 assert(H.applied('hosts'));
 const hostsFile=JSON.parse(read('explorer/host-params-hosts.json')).hosts;
 for(const host of ['HD 189733','TRAPPIST-1','WASP-189']){
  const m=T.system(host),prot=hostsFile[host].rp[0],ph=T.photosphere(m.star);
  const r=T.rotationOf(m.star);
  assert(r&&r.prot===prot,host+': measured P_rot '+prot+' d reaches Tours');
  const want=Math.min(.5,T.STAR_DAYS_PER_SECOND/prot);
  assert(Math.abs(r.spin-want)<1e-12,host+': spin = '+T.STAR_DAYS_PER_SECOND+' d/s ÷ P_rot');
  assert(/measured rotation period/.test(T.spinNote(m.star).detail),host+': note says the period is measured');
  assert(ph.spin===r.spin&&ph.spinBase>0&&ph.spinBase!==ph.spin,host+': photosphere.spin (read by surface, spots, arcades, prominences, flares and StarGL) is the measured rate');
 }
 const unmeasured=Object.keys(hostsFile).find(h=>!hostsFile[h].rp&&T.system(h)?.plotted?.length&&!SC.of(T.system(h).star).compact);
 assert(!T.rotationOf(T.system(unmeasured).star),unmeasured+': no measured period');
 { const ph=T.photosphere(T.system(unmeasured).star);assert(ph.spin===ph.spinBase,unmeasured+': photosphere keeps the class default rate') }
 assert(/illustrative \(class default\)/.test(T.spinNote(T.system(unmeasured).star).detail),unmeasured+': class default labelled');
 // Every overlay reads photosphere.spin; it must be the measured rate once the hosts file applies.
 const tsrc=read('explorer/tours.js');
 assert(!/spin:spin|,spin,tilt/.test(tsrc),'every stellar map goes through spinner()');
 console.log('Task 029: measured i★ sets the pole tilt toward us (KELT-9, WASP-189 with λ; kap And alone); drawn ψ within published errors; unmeasured hosts unchanged.');
 console.log('Spin axis on the orbit normal (Space and Systems), measured λ tilt, captions in both views verified.');
 console.log('Task 026: GPU and CPU frames agree (one λ source) for KELT-9 b, WASP-189 b, WASP-33 b, TRAPPIST-1 b; measured P_rot drives spin (HD 189733, TRAPPIST-1, WASP-189); '+unmeasured+' keeps the class default.');
 console.log(rows.map(r=>r[0]+' λ='+r[1]+'° axis–normal '+r[2]+'°').join('\n'))
})().catch(e=>{console.error(e);process.exitCode=1});
