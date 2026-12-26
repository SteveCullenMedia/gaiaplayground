// Task 048: Earth and the Moon on the GPU (sol-gl.js). Node checks need nothing; the browser part needs Chromium.
// Everything here runs on mocks or software graphics: it checks rules and pictures, not the speed of any device.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const G=require('../dist/explorer/sol-gl.js'),dist=path.join(__dirname,'../dist');
// ---- The work per frame does not grow with the radius: only what is on screen is shaded, up to a cap. ----
{
 const box=[0,0,1366,1024],px=(r,moving)=>{const p=G.plan({x:683,y:512,r,dpr:2,ext:1.01,box,moving});return p.w*p.h};
 const screen=2*1366*2*1024;
 assert(px(100)<px(400)&&px(400)<=screen);
 const large=[900,2000,7000,40000].map(r=>px(r));
 for(const v of large)assert.equal(v,large[0],'same pixels at every radius once the view is full');
 assert(large[0]<=G.CAP.still**2*1024/1366+G.CAP.still,'still cap');
 // Mocked timing: at a fixed cost per pixel, zooming past full screen adds no time, and motion costs less than a still.
 const ms=r=>px(r,true)*1e-6;assert.equal(ms(7000),ms(900));assert(px(7000,true)<px(7000)/3);
 assert.equal(G.plan({x:-900,y:0,r:100,dpr:2,ext:1.01,box}),null,'off screen: nothing to draw');
 // The picture is anchored to whole device pixels.
 const p=G.plan({x:300.3,y:200.7,r:50,dpr:2,ext:1.01,box});assert.equal(p.x0*2%1,0);assert.equal(p.w/p.scale,p.cw)
}
// ---- Tiles: only visible ones, a level that matches the zoom, and never more than the cache can hold on an iPad view.
{
 const q={V:[0,0,1],R:[1,0,0],D:[0,1,0]};
 assert.equal(G.level('moon','color',1/200,2048),null,'the globe map is enough for a small disc');
 assert.equal(G.level('moon','color',1/1000,2048),2);assert.equal(G.level('moon','color',1/4000,2048),3);assert.equal(G.level('moon','color',1/40000,2048),3);
 assert.equal(G.level('moon','relief',1/40000,2048),2);assert.equal(G.level('mars','color',1/4000,2048),null);
 const all=G.visible(2,q,[-1,-1,1,1]),part=G.visible(3,q,[-.17,-.13,.17,.13]);
 assert(all.length>40&&all.length<96,'about half of 96 tiles face the viewer: '+all.length);assert(part.length<=36,'close-up tiles '+part.length);
 assert(all[0].key.startsWith('2/4-'),'face 4 is the north pole, seen from the north');
 for(const f of G.FACES){const [n,u,v]=f;assert.equal(n.reduce((s,x,i)=>s+x*u[i],0)+n.reduce((s,x,i)=>s+x*v[i],0),0)}
}
// The clouds turn over the ground slowly, and the same date always gives the same place.
assert.equal(G.drift(9856.5),G.drift(9856.5));assert(G.drift(1)>0&&G.drift(1)<.05);assert(G.drift(-5)>=0);
// ---- The Moon's orientation (IAU lunar terms) against Astronomy Engine's own libration, which is independent. ----
{
 global.window=globalThis;global.Astronomy=require('../dist/explorer/astro.js');global.location={search:''};
 (0,eval)(fs.readFileSync(dist+'/explorer/sol.js','utf8')+';globalThis.Sol=Sol');
 let worst=0,wide=[0,0];
 for(let i=0;i<60;i++){
  Sol.epoch=Date.UTC(2020,0,1)+i*41.3*864e5;
  const mine=Sol.facing('moon','earth',0),t=Astronomy.MakeTime(new Date(Sol.epoch)),l=Astronomy.Libration(t);
  worst=Math.max(worst,Math.abs(mine.lon-l.elon),Math.abs(mine.lat-l.elat));wide=[Math.max(wide[0],Math.abs(mine.lon)),Math.max(wide[1],Math.abs(mine.lat))];
  assert(Math.abs(Sol.lit('moon','earth',0)-Astronomy.Illumination('Moon',t).phase_fraction)<.003,'lit fraction')
 }
 assert(worst<.15,'libration differs by '+worst.toFixed(3)+' deg');assert(wide[0]>5&&wide[1]>5);
 // The camera for "as seen from Earth" looks along that line.
 const v=Sol.camera(Sol.from('moon','earth',0)).V,a=Sol.helio('moon',0),b=Sol.helio('earth',0),e=b.map((x,k)=>x-a[k]),n=Math.hypot(...e);
 for(let k=0;k<3;k++)assert(Math.abs(v[k]-e[k]/n)<1e-9);
 assert.equal(Sol.lights,false,'city lights are off by default');
 console.log('sol gl: pixel cap, tile choice, clouds repeatable; Moon libration within '+worst.toFixed(3)+' deg of astro.js on 60 dates')
}
(async()=>{
 let chromium;try{({chromium}=require('playwright'))}catch{console.log('sol gl: browser part skipped (no Playwright)');return}
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
 let requests=[];
 const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';requests.push(p);fs.readFile(dist+p,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'});r.end(d)})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/explorer/';
 let browser;try{browser=await chromium.launch()}catch{console.log('sol gl: browser part skipped (no Chromium)');server.close();return}
 const errors=[],open=async q=>{const p=await browser.newPage({viewport:{width:640,height:480},reducedMotion:'reduce'});p.on('pageerror',e=>errors.push(q+': '+e.message));
  await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>undefined}));await p.goto(base+q);await p.waitForFunction(()=>typeof SolSpace!=='undefined'&&observatory.active&&Sol.surface('earth').kind==='map',null,{timeout:45000});return p};
 try{
  // One still of each body, GPU and CPU, from the same maps.
  const still=p=>p.evaluate(async()=>{
   const out={};Sol.epoch=Date.UTC(2026,11,25);
   for(const id of ['earth','moon','mars','jupiter']){
    Sol.want(id,300,1024);await Sol.ready(id);
    const c=document.createElement('canvas');c.width=c.height=260;const g=c.getContext('2d',{willReadFrequently:true}),h=Sol.helio(id,0),shot=()=>{g.clearRect(0,0,260,260);Sol.draw(g,{id},130,130,115,{rotation:Math.atan2(-h[0],h[1])+.9,tilt:1.25},0,{detail:false,load:false});return [...g.getImageData(0,0,260,260).data]};
    const a=shot(),b=shot();out[id]={gpu:!!Sol.canvas(id).gpu,a,same:a.every((v,i)=>v===b[i])}
   }
   return out
  });
  const [gp,cp]=await Promise.all([open('?system=Earth&close=1'),open('?system=Earth&close=1&solgl=0')]),[g,c]=await Promise.all([still(gp),still(cp)]),report=[];
  for(const id in g){
   assert(g[id].gpu,id+' on the GPU');assert(!c[id].gpu,id+' on the CPU with solgl=0');assert(g[id].same,id+': the same still twice');
   let sum=0,n=0;const A=g[id].a,B=c[id].a;
   for(let i=0;i<A.length;i+=4)if(A[i+3]||B[i+3]){n++;for(let k=0;k<3;k++)sum+=Math.abs(A[i+k]*A[i+3]-B[i+k]*B[i+3])/255/3}
   const mean=sum/n;report.push(id+' '+mean.toFixed(1));assert(mean<5,id+': GPU and CPU differ by '+mean.toFixed(2)+' of 255')
  }
  // Jupiter's map is ruled in planetocentric latitude. A map that is white north of 30 deg must turn white there on the
  // drawn, flattened globe: planetographic sampling would put the step at 26.8 deg.
  const step=p=>p.evaluate(async()=>{
   const cv=document.createElement('canvas');cv.width=1024;cv.height=512;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1024,512);x.fillStyle='#fff';x.fillRect(0,0,1024,Math.round(512*60/180));
   const get=SolMaps.get;SolMaps.get=(id,...a)=>id==='jupiter'?createImageBitmap(cv):get.call(SolMaps,id,...a);
   Sol.drop('jupiter');Sol.want('jupiter',300,1024);await Sol.ready('jupiter');
   const F=Sol.frame('jupiter',0),L=Sol.helio('jupiter',0).map(v=>-v),k=L[0]*F.N[0]+L[1]*F.N[1]+L[2]*F.N[2],e=L.map((v,i)=>v-k*F.N[i]),n=Math.hypot(...e),u=e.map(v=>v/n);
   const view={rotation:Math.atan2(u[0],-u[1]),tilt:Math.acos(u[2])},cam=Sol.camera(view),c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d',{willReadFrequently:true});
   Sol.draw(g,{id:'jupiter'},200,200,180,view,0,{detail:false,load:false});
   const b=Sol.BODY.jupiter,q=b.polar/b.eq,at=lat=>{const s=Math.sin(lat*Math.PI/180),o=Math.cos(lat*Math.PI/180),r=1/Math.hypot(o,s/q),p=u.map((v,i)=>r*(o*v+s*F.N[i])),d=w=>p[0]*w[0]+p[1]*w[1]+p[2]*w[2];return g.getImageData(Math.round(200+180*d(cam.R)),Math.round(200+180*d(cam.Dn)),1,1).data[1]};
   SolMaps.get=get;const out=[at(28.6),at(31.4),!!Sol.canvas('jupiter').gpu];Sol.drop('jupiter');return out
  });
  for(const [p,gpu] of [[gp,true],[cp,false]]){const [south,north,on]=await step(p);assert.equal(on,gpu);assert(north>150&&south<north/3,'Jupiter latitude, '+(gpu?'GPU':'CPU')+': '+[south,north])}
  // City lights: off by default and not downloaded; the switch loads them, changes the night side, and is remembered.
  assert(!requests.some(r=>/earth-night/.test(r)),'the lights map is not fetched while lights are off');
  assert(!/lights=1/.test(gp.url()));
  await gp.evaluate(()=>document.getElementById('solLights').click());
  await gp.waitForFunction(()=>SolGL.has('earth','night'),null,{timeout:20000});
  await gp.waitForFunction(()=>/lights=1/.test(location.search)||(ExplorerURL.sync(Explorer.snapshot(false)),/lights=1/.test(location.search)),null,{timeout:10000});
  assert.equal(await gp.getAttribute('#solLights','aria-pressed'),'true');assert.equal(await gp.evaluate(()=>observatory.snapshot().lights),true);
  await gp.reload();await gp.waitForFunction(()=>typeof Sol!=='undefined'&&observatory.active,null,{timeout:45000});assert.equal(await gp.evaluate(()=>Sol.lights),true,'a link with lights=1 opens with lights on');
  await gp.goto(base+'?system=Earth&close=1&lights=1');await gp.waitForFunction(()=>observatory.active&&SolGL.has('earth','night'),null,{timeout:45000});
  await gp.evaluate(()=>observatory.restore({...observatory.snapshot(),lights:false}));assert.equal(await gp.evaluate(()=>Sol.lights),false,'a saved view brings its own setting');
  assert.equal(await gp.evaluate(()=>{Sol.lights=true;const a=SolSpace.sequence({kind:'body',body:'earth'}).sol.lights;Sol.lights=false;return a===true&&SolSpace.sequence({kind:'body',body:'earth'}).sol.lights===undefined}),true,'a Studio film keeps the setting it was made with');
  // Task 074. Orbit lines cut at the edge of the canvas look like the whole lines, dashes included.
  // The date is fixed, or the dashes fall elsewhere on every run. Above 2000 px/AU the whole line is no reference: its
  // points lie a million pixels away, where the browser's 32-bit numbers round (up to 4 % of the ink at 20000; an error
  // of 0.1 px in the dashes gives 11 %, and the cut line stays under 0.5 % at the scales below).
  const cut=await gp.evaluate(()=>{
   const date=Sol.epoch;Sol.epoch=Date.UTC(2026,11,25);
   const W=640,H=480,pluto=Sol.model().planets.at(-1),at=Sol.position(pluto,0),worst=[];
   for(const s of [6,60,400,2000]){
    const [a,b]=[true,false].map(clip=>{const cv=document.createElement('canvas');cv.width=2*W;cv.height=2*H;const c=cv.getContext('2d',{willReadFrequently:true});c.setTransform(2,0,0,2,0,0);if(!clip)c.getTransform=undefined;
     for(const p of Sol.model().planets)for(const front of [false,true])Sol.path(c,p,q=>[W/2+s*(q[0]-at[0]),H/2+s*(q[1]-at[1]),q[2]],0,front,false,0);return c.getImageData(0,0,2*W,2*H).data});
    let n=0,sum=0,ink=0;for(let i=3;i<a.length;i+=4){const d=Math.abs(a[i]-b[i]);sum+=d;ink+=b[i];if(d>40)n++}worst.push([s,n,sum/ink,ink])
   }Sol.epoch=date;return worst});
  for(const [s,n,share,ink] of cut)assert(ink>0&&n<12&&share<.02,'orbit lines at '+s+' px/AU: '+n+' pixels differ, '+(100*share).toFixed(2)+' % of the ink');
  // Zooming: each map layer is read once per size, the pixels shaded stop growing, and the budget holds with tiles in.
  requests=[];
  const z=await gp.evaluate(async()=>{
   const st=observatory.snapshot(),frame=()=>new Promise(r=>requestAnimationFrame(r)),px=[];
   // Task 074: at most two tiles are uploaded per picture, whatever arrives, and no dashed line is longer than the screen.
   const G=WebGL2RenderingContext.prototype,sub=G.texSubImage3D,draw=G.drawArrays,C=CanvasRenderingContext2D.prototype,lt=C.lineTo,mt=C.moveTo,bp=C.beginPath,sk=C.stroke;let tiles=0,most=0,length=0,longest=0,x0=0,y0=0;
   G.texSubImage3D=function(...a){tiles++;return sub.apply(this,a)};G.drawArrays=function(...a){most=Math.max(most,tiles);tiles=0;return draw.apply(this,a)};
   C.beginPath=function(){length=0;return bp.call(this)};C.moveTo=function(x,y){x0=x;y0=y;return mt.call(this,x,y)};C.lineTo=function(x,y){length+=Math.hypot(x-x0,y-y0);x0=x;y0=y;return lt.call(this,x,y)};C.stroke=function(){longest=Math.max(longest,length);return sk.call(this)};
   for(let k=0;k<24;k++){observatory.restore({...st,zoom:st.zoom*1.2**(k-4)});await frame();await frame();px.push(SolGL.status().pixels)}
   for(let i=0;i<150&&SolGL.status().pending;i++)await new Promise(r=>setTimeout(r,50));
   const b=SolMaps.budget(),s=SolGL.status();return {px,used:b.used,peak:b.peak,limit:b.limit,placed:s.placed,failed:s.failed,state:s.state,gpu:!!Sol.canvas('earth').gpu,most,longest}
  });
  assert(z.most>0&&z.most<=2,'tiles uploaded for one picture: '+z.most);assert(z.longest<3*(640+480),'longest line drawn while zooming: '+z.longest);
  assert(z.gpu&&z.state==='ready'&&z.failed===0,'zoom: '+JSON.stringify(z));assert(z.placed>0,'tiles arrived: '+JSON.stringify(z));
  assert(Math.max(...z.px)<=1024*1024,'pixels per frame stay capped');assert(z.px.at(-1)<=640*480*1.1,'full-screen Earth costs one screen');
  assert(z.peak<=z.limit,'map memory '+(z.peak/1048576).toFixed(0)+' MB within '+(z.limit/1048576));
  const whole=requests.filter(r=>/sol\/earth-/.test(r));assert.equal(new Set(whole).size,whole.length,'no map read twice while zooming: '+whole.join(' '));
  // Task 074: 4096 files (32 MB each while decoded) come one at a time, also with city lights on.
  const big=await gp.evaluate(async()=>{
   Sol.lights=true;Sol.drop('earth');await SolMaps.release('earth');const get=SolMaps.get;let now=0,most=0,n=0;
   SolMaps.get=async(b,size,o)=>{if(SolMaps.tierFor(b,size,o.layer,o)<=2048)return get(b,size,o);n++;most=Math.max(most,++now);try{return await get(b,size,o)}finally{now--}};
   Sol.want('earth',2000);await Sol.ready('earth');SolMaps.get=get;Sol.lights=false;return {most,n,all:['color','cloudday','water','night'].every(l=>SolGL.has('earth',l))}});
  assert.deepEqual(big,{most:1,n:3,all:true},'large maps one at a time');
  // Letting one body go leaves the others.
  assert.deepEqual(await gp.evaluate(async()=>{Sol.want('moon',200);await Sol.ready('moon');Sol.drop('moon');return [SolGL.has('moon'),SolGL.has('earth')]}),[false,true]);
  // Graphics lost: the CPU picture takes over, still from the maps; restored: back to the GPU.
  await gp.evaluate(()=>{window.__lose=SolGL.context().getExtension('WEBGL_lose_context');__lose.loseContext()});
  const drawn=want=>gp.waitForFunction(w=>{observatory.invalidate();return Sol.surface('earth').kind==='map'&&!!Sol.canvas('earth')?.gpu===w&&(w||Sol.canvas('earth')?.width>8)},want,{timeout:20000});
  await drawn(false);await gp.evaluate(()=>__lose.restoreContext());await drawn(true);
  // A browser that refuses the colour map on the GPU still shows the spacecraft map, drawn by the CPU.
  const bad=await browser.newPage({viewport:{width:640,height:480},reducedMotion:'reduce'});
  await bad.addInitScript(()=>{const f=WebGL2RenderingContext.prototype.texImage2D;WebGL2RenderingContext.prototype.texImage2D=function(...a){if(a.at(-1) instanceof ImageBitmap)throw new TypeError('refused');return f.apply(this,a)}});
  await bad.goto(base+'?system=Earth&close=1');
  await bad.waitForFunction(()=>typeof Sol!=='undefined'&&typeof SolGL!=='undefined'&&SolGL.status().state==='failed'&&Sol.surface('earth').kind==='map'&&Sol.canvas('earth')&&!Sol.canvas('earth').gpu,null,{timeout:30000});await bad.close();
  assert.deepEqual(errors,[]);
  console.log('sol gl (software graphics, not a device): GPU and CPU stills agree, mean difference of 255: '+report.join(', ')+'; lights off by default, saved in link, view and film; zoom reads each map once; map memory '+(z.peak/1048576).toFixed(0)+' of '+(z.limit/1048576)+' MB')
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
