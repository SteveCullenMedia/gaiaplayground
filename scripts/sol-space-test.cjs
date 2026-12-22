// Sol in Space and films (task 039). Part 1 (Node): Space positions, IAU poles, orbit handedness, sky and film poses.
// Part 2 (headless Chromium, SwiftShader; skipped without Playwright): the real app. Film frames repeat exactly whatever
// was viewed before, and Sol survives Systems -> Space -> Studio -> Space and Back. Timings printed are NOT device times.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8'),A=require('../dist/explorer/astro.js');
const ctx={Astronomy:A,location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,URLSearchParams,performance,console,setTimeout,Promise};
ctx.window=ctx;vm.createContext(ctx);
ctx.Cinema={key:(t,yaw)=>({t,yaw})};
vm.runInContext(read('explorer/sol.js')+';'+read('explorer/sol-space.js')+';this.SolSpace=SolSpace',ctx);
const {Sol,SolSpace:X}=ctx,START=Date.UTC(2000,0,1,12),D=Math.PI/180;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
const ecl=v=>[v[0],v[2],v[1]];   // local -> ecliptic

// 1. Space positions are Sol's for two dates and for any Sol.epoch: x = ecliptic x, y = north, z = ecliptic y.
for(const iso of ['2026-12-22T09:30:00Z','1986-01-24T17:59:00Z']){
 const ms=Date.parse(iso),t=(ms-START)/864e5,seen=[];
 Sol.epoch=ms;const m=Sol.model(),truth=new Map([...m.planets,...m.moons].map(p=>[p.id,Sol.position(p,0)]));
 for(const epoch of [ms,Date.parse('2031-03-03T03:03:03.123Z')]){
  Sol.epoch=epoch;
  for(const p of [...m.planets,...m.moons]){
   const s=truth.get(p.id),q=X.position(p,t),want=[s[0],s[2],-s[1]];   // Systems' plane is [x, -y, z]
   assert.ok(Math.hypot(...q.map((v,k)=>v-want[k]))<1e-11,p.name+' '+iso);seen.push(q.join())
  }
 }
 assert.deepEqual(seen.slice(0,seen.length/2),seen.slice(seen.length/2),'positions are bit-identical whatever Sol.epoch is')
}
Sol.epoch=Date.parse('2026-12-22T00:00:00Z');
const t0=(Sol.epoch-START)/864e5,model=Sol.model(),by=id=>model.planets.find(p=>p.id===id);

// 2. Poles in Space: angle to the orbit normal is the fact-sheet obliquity (Uranus on its side, Venus upside down).
for(const p of model.planets){
 const a=ecl(X.position(p,t0)),b=ecl(X.position(p,t0+1)),n=unit(cross(a,b)),row=Sol.BODY[p.id],spin=row.positivePole?1:Math.sign(row.pole[5]);
 const tilt=Math.acos(spin*dot(n,unit(ecl(X.pole(p.id,t0)))))/D;
 assert.ok(Math.abs(tilt-row.obl)<.5,p.name+' obliquity in Space '+tilt.toFixed(2)+' vs '+row.obl)
}
// 3. Handedness on screen: from ecliptic north every planet moves counterclockwise (Space camera basis r, u).
const cam=(yaw,pitch)=>({f:[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r:[Math.cos(yaw),0,-Math.sin(yaw)],u:[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)]});
const north=cam(.4,-1.4);
for(const p of model.planets){const s=[0,1].map(d=>X.position(p,t0+d)).map(v=>[dot(v,north.r),dot(v,north.u)]);assert.ok(s[0][0]*s[1][1]-s[0][1]*s[1][0]>0,p.name+' orbits counterclockwise from the north')}
// Solar axis: 7.25 deg from ecliptic north, ascending node of the equator at 75.77 deg (IAU / Carrington elements).
const sp=ecl(X.SUN.pole);assert.ok(Math.abs(Math.acos(sp[2])/D-7.25)<.01&&Math.abs(Math.atan2(sp[0],-sp[1])/D-75.77)<.05,'solar pole');

// 4. Earth from afar: depth = (R_E/R_Sun)^2 = 84.05 ppm for a uniform disk, central crossing about 13 h.
ctx.Photometry={limb:()=>({a:0,b:0}),limbs:()=>null,blocked:(k,d)=>d<=1-k?k*k:0};
const c=X.curve(by('earth'),t0);assert.ok(Math.abs(c.depth*1e6-84.05)<.1,'depth '+c.depth*1e6);assert.ok(Math.abs(c.duration*24-13)<.3,'duration '+c.duration*24+' h');

// 5. Film poses are pure functions of (project, t), whatever Sol.epoch is; the camera sees Saturn's sunlit ring face.
const at=Date.parse('2026-12-22T09:00:00Z');
for(const s of [{kind:'tour',body:null,at},{kind:'body',body:'saturn',at},{kind:'body',body:'moon',at}]){
 assert.ok(X.valid(s));
 for(const t of [0,.13,.37,.5,.71,1]){
  const e=Sol.epoch,a=X.shot(s,t);Sol.epoch=e+123456789.5;const b=X.shot(s,t);Sol.epoch=e;assert.deepEqual(a,b,s.kind+' pose at '+t);
  assert.ok(Math.abs(dot(a.f,a.r))<1e-12&&Math.abs(Math.hypot(...a.f)-1)<1e-12)
 }
}
for(const t of [.5,.75,1]){const q=X.shot({kind:'body',body:'saturn',at},t),n=X.pole('saturn',(q.ms-START)/864e5),P=X.position(by('saturn'),(q.ms-START)/864e5);
 assert.ok(dot(n,P.map(v=>-v))*dot(n,q.eye.map((v,k)=>v-P[k]))>0,'lit ring face at '+t)}
assert.deepEqual({...X.target('Saturn')},{kind:'body',body:'saturn'});assert.equal(X.target('Sun').kind,'tour');assert.equal(X.target('TRAPPIST-1'),null);
assert.ok(!X.valid({kind:'body',body:'vulcan',at})&&!X.valid({kind:'tour',at:NaN}));
console.log('ok   Node: positions on 2 dates, poles, handedness, solar axis, Earth transit '+(c.depth*1e6).toFixed(1)+' ppm / '+(c.duration*24).toFixed(1)+' h, film poses');

// ---- Browser ----
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: playwright not available');process.exit(0)}
(async()=>{
 const port=8797,srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',path.join(__dirname,'../dist')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,800));
 let browser;try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP: no browser');srv.kill();process.exit(0)}
 const base='http://127.0.0.1:'+port+'/explorer/',errors=[];
 const open=async q=>{const p=await browser.newPage({viewport:{width:1180,height:820},reducedMotion:'reduce'});p.on('pageerror',e=>errors.push(q+' '+e.message));await p.goto(base+q);return p};
 const sol=p=>p.waitForFunction(()=>typeof SolSpace!=='undefined'&&cinema.active&&cinema.project(false)?.sol,null,{timeout:40000});
 // Hash the film canvas at given times through SolSpace.render, the one path preview, playback and export share.
 const hashes=(p,at,ts)=>p.evaluate(async([at,ts])=>{
  const film={...cinema.project(false)};film.sol={...film.sol,at};await SolSpace.filmReady(film.sol);
  const cv=document.createElement('canvas');cv.width=960;cv.height=540;const g=cv.getContext('2d',{willReadFrequently:true}),out=[],ms=[];
  for(const t of ts){const a=performance.now();g.setTransform(.75,0,0,.75,0,0);SolSpace.render(g,1280,720,film,t,true);const d=new Uint32Array(g.getImageData(0,0,960,540).data.buffer);ms.push(performance.now()-a);let h=2166136261;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);out.push(h>>>0)}
  return {out,ms:ms.map(Math.round),map:Sol.surface('earth').kind}
 },[at,ts]);
 try{
  const film=async()=>{
   const p=await open('?film=Solar%20System');await sol(p);const one=await hashes(p,at,[.05,.4,.73]);assert.equal(one.map,'map','Earth uses its spacecraft map');
   // A different path to the same frames: other times first, a different Sol.epoch, reversed order.
   await p.evaluate(()=>{Sol.epoch=Date.UTC(2040,1,2,3,4,5,678)});await hashes(p,at,[.41,.72]);
   const two=await hashes(p,at,[.73,.4,.05]);assert.deepEqual(two.out.reverse(),one.out,'same frame hashes on a second pass in another order');
   assert.equal(new Set(one.out).size,3);await p.close();return one
  };
  const again=async()=>{const p=await open('?film=Solar%20System');await sol(p);const r=await hashes(p,at,[.4]);await p.close();return r};
  const travel=async()=>{
   const p=await open('?system=Saturn'),inside=n=>p.waitForFunction(n=>window.SpaceFlight?.host==='Solar System'&&(!n||SpaceFlight.planet?.name===n)&&!SpaceFlight.camera().state.motion,n,{timeout:40000});
   await p.waitForFunction(()=>observatory.active&&document.getElementById('sysLocal').offsetParent,null,{timeout:40000});
   assert.ok(await p.isVisible('#filmObject'),'Film button shown for Sol');
   await p.click('#sysLocal');await inside('Saturn');await p.waitForTimeout(300);
   const mode=await p.evaluate(()=>[document.querySelector('[data-sh=scale]').textContent,document.querySelector('[data-sh=size]').textContent]);
   assert.match(mode[0],/real scale/i);assert.equal(mode[1],'Real scale');await p.waitForURL(/space=Saturn/,{timeout:10000});
   await p.click('#studioTab');await sol(p);assert.equal(await p.evaluate(()=>cinema.project(false).sol.body),'saturn');
   await p.click('#xBack');await inside('Saturn');
   await p.click('#dest-sky');await p.waitForFunction(()=>Explorer.top()==='sky'&&!Explorer.busy);assert.deepEqual(await p.evaluate(()=>SolSpace.held),{},'maps released on leaving');
   await p.click('#dest-space');await inside('Saturn');await p.close()
  };
  const exported=async()=>{   // Studio's own export with a recording encoder: every frame hash, twice in one session.
   const p=await browser.newPage({viewport:{width:1180,height:820}});p.on('pageerror',e=>errors.push('export '+e.message));
   await p.addInitScript(()=>{window.__h=[];window.VideoEncoder=class{static async isConfigSupported(c){return {supported:true,config:c}}
    constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0;this.c=document.createElement('canvas')}configure(){this.state='configured'}
    encode(f){const c=this.c;c.width=320;c.height=180;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(f,0,0,320,180);const d=x.getImageData(0,0,320,180).data;let h=2166136261;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);window.__h.push(h>>>0);
     this.o.output({type:'key',timestamp:f.timestamp,byteLength:8,copyTo(){}},{decoderConfig:{description:new Uint8Array([1,2,3])}})}async flush(){}close(){this.state='closed'}}});
   await p.goto(base+'?film=Mars');await sol(p);
   await p.evaluate(()=>{const s=document.getElementById('csDuration');s.value=6;s.dispatchEvent(new Event('change'))});
   const run=async()=>{
    await p.waitForFunction(()=>{const b=document.getElementById('csOutput');return !b.disabled&&!previewStars&&requested===tier},null,{timeout:30000});
    await p.evaluate(()=>{window.__h=[];document.getElementById('csOutput').click()});await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:30000});
    await p.evaluate(()=>{document.getElementById('csRate').value='30';document.getElementById('csPixels').value='1';document.getElementById('csRate').onchange()});await p.waitForTimeout(300);
    await p.evaluate(()=>document.getElementById('csRender').click());
    await p.waitForFunction(()=>/MB/.test(document.getElementById('csSize').textContent)&&!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:120000});
    const r=await p.evaluate(()=>({h:window.__h,e:document.getElementById('csError').textContent}));await p.evaluate(()=>document.getElementById('csClose').click());return r
   };
   const a=await run();await p.evaluate(()=>{const s=document.getElementById('csSeek');s.value=3333;s.dispatchEvent(new Event('input'))});const b=await run();await p.close();
   assert.equal(a.e,'');assert.equal(a.h.length,180);assert.deepEqual(a.h,b.h,'two exports give identical frames');return new Set(a.h).size
  };
  const [one,two,,unique]=await Promise.all([film(),again(),travel(),exported()]);
  assert.equal(two.out[0],one.out[1],'same frame hash in a separate page load');assert.deepEqual(errors,[]);
  console.log('ok   Browser: film frames repeat across order, epoch, page load; export twice identical (180 frames, '+unique+' distinct); Systems > Space > Studio > Back > Sky > Space keeps Saturn');
  console.log('     960x540 film frames, SwiftShader host under parallel load, not a device: overview '+one.ms[0]+' ms, Earth '+one.ms[1]+' ms, Saturn '+one.ms[2]+' ms');
  console.log('SOL_SPACE_OK')
 }catch(e){console.error(e);console.log('SOL_SPACE_FAIL');process.exitCode=1}finally{await browser.close();srv.kill()}
})();
