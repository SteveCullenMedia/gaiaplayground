// Rebuild the projection from the local catalog. Observed films additionally
// pin one bundled TESS cycle. Never substitute another visit or a model-only cut.
const Documentary=(()=>{
 let hosts,planets,pending;
 const cache=new Map(),visits=new Map(),packs=new Map();
 function catalog(){
  if(!pending)pending=Promise.all([get('hosts7.json'),get('planets.json')]).then(([all,data])=>{
   hosts=new Map();planets=data;
   for(const h of all)for(const p of h.planets)hosts.set(p,h);
   return hosts
  }).catch(err=>{pending=null;throw err});
  return pending
 }
 // Task 026: a scene records the limb-darkening table it was built with
 // (Photometry.limbs(): null = assumed linear u = 0.54, else the Claret grid).
 // When the grid arrives after a scene was cached, the scene and its TESS
 // visits are rebuilt, so a film never keeps the law that happened to be
 // loaded first (the race behind the flaky studio-params test).
 const law=()=>typeof Photometry.limbs==='function'?Photometry.limbs():null;
 function scene(name,cycle){
  if(cycle!=null){
   const v=visits.get(name)?.get(cycle);if(!v||v.table===law())return v||null;
   const a=scene(name);if(!a)return null;
   const film=observed(a,v.tess);visits.get(name).set(cycle,film);return film
  }
  const table=law();
  if(cache.has(name)&&cache.get(name).table===table)return cache.get(name);
  const host=hosts?.get(name);if(!host)return null;
  const system=Orbits.system(host,planets),planet=system.planets.find(p=>p.name===name);
  const g=Photometry.configure(Sight.geometry(system.star,planet));
  if(!g.valid||!g.through||!g.unit||!g.k||!planet.a)return null;
  const curve=Array.from({length:361},(_,i)=>Photometry.forceModel(g,(i/360-.5)*g.span,false));
  const a={name,host,system,planet,g,curve,peak:Math.max(...curve),table};
  cache.set(name,a);return a
 }
 // The observed-visit film from a scene and its TESS rows (also used to rebuild
 // a cached visit after the limb-darkening table changes).
 function observed(a,{cycle,sector,tic,key,rows}){
  // Recorded minutes are relative to the predicted midpoint. Use the full
  // window, including any gaps, and the same model clock for disk and plot.
  const {g}=a,half=Math.ceil(Math.max(-rows[0][0],rows.at(-1)[0],g.span*720));
  const span=half/720;
  const curve=Array.from({length:361},(_,i)=>Photometry.forceModel(g,(i/360-.5)*span,false));
  const flux=rows.map(r=>r[1]),lo=Math.min(100*(1-Math.max(...curve)),...flux),hi=Math.max(100,...flux);
  const pad=Math.max(.001,(hi-lo)*.09);
  return {...a,curve,peak:Math.max(...curve),tess:{cycle,sector,tic,key,rows,half,lo:lo-pad,hi:hi+pad}}
 }
 function pack(file){
  if(!packs.has(file))packs.set(file,get('explorer/research/'+file+'.json')
   .catch(error=>{packs.delete(file);throw error}));
  return packs.get(file)
 }
 async function visit(name,cycle){
  if(typeof name!=='string'||!Number.isSafeInteger(cycle))throw Error('Invalid TESS visit.');
  if(scene(name,cycle))return scene(name,cycle);
  const [,index]=await Promise.all([catalog(),pack('tess')]);
  const a=scene(name),info=index[name];
  if(!a||!info?.cycles?.includes(cycle)||!Number.isInteger(info.part))throw Error('TESS visit unavailable.');
  const events=(await pack('windows-'+info.part))[name];
  const rows=events?.find(v=>v.cycle===cycle)?.rows;
  if(!Array.isArray(rows)||rows.length<2||!rows.every((r,i)=>Array.isArray(r)&&r.length===2&&
    r.every(Number.isFinite)&&r[1]>0&&(!i||r[0]>rows[i-1][0])))throw Error('Incomplete TESS visit.');
  const {sector,tic,key}=info;
  const film=observed(a,{cycle,sector,tic,key,rows});
  if(!visits.has(name))visits.set(name,new Map());
  visits.get(name).set(cycle,film);return film
 }
 function sequence(a,radius,portrait,square=false){
  const {host,name,tess}=a,p=host.p,k=Cinema.key;
  const d=Math.max(5,host.d/3.26156),start=Math.max(d*1.8,radius/3.26156*1.2);
  const caption=tess?'TESS Sector '+tess.sector+'  ·  Cycle '+tess.cycle+'  /  Derived transit':'A transit seen from Earth';
  return {id:-3,name,caption,documentary:name,...(tess?{cycle:tess.cycle}:{}),duration:20,portrait,square,titles:true,color:0,light:1,size:1,hosts:false,trails:false,keys:[
   k(0,-68,34,start,58,-6,0,p.map(v=>v*.5)),k(.22,-26,14,d*.7,50,1,0,p),k(.4,18,6,.14,47,0,0,p),k(1,20,6,.14,47,0,0,p)]}
 }
 function observedChart(c,w,h,a,u,flux,stage,dot,text){
  const {cycle,sector,rows,half,lo,hi}=a.tess;
  const tall=h>w,wide=w>h,left=wide?141:106,right=w-(wide?101:46);
  const top=tall?854:495,height=tall?200:105,bottom=top+height;
  const X=x=>left+(right-left)*x,Y=y=>top+height*(hi-y)/(hi-lo);
  const px=X(u),minute=(u*2-1)*half;
  c.save();
  c.fillStyle='#060f20bf';c.fillRect(left,top,right-left,height);
  c.textAlign='right';
  for(const f of [hi,(hi+lo)/2,lo]){
   c.fillStyle='#94bcde3d';c.fillRect(left,Y(f),right-left,1);
   text(f.toFixed(2)+'%',left-12,Y(f)+6,16,'#bed3ea')
  }
  c.fillStyle='#a9d6ff40';c.fillRect(X(.5),top,1,height);
  // Each point is a real normalized measurement, never a connecting line.
  for(const [x,y] of rows)dot(X(.5+x/(2*half)),Y(y),wide?3.1:2.55,x<=minute?'#a9c7ff':'#89b3ff8c');
  const model='#74f6da',live=100*(1-flux);
  for(const past of [false,true]){
   c.beginPath();c.lineWidth=past?3.4:2.4;c.strokeStyle=past?model:'#74f6da7d';
   for(let i=0;i<=(past?360*u:360);i++)c.lineTo(X(i/360),Y(100*(1-a.curve[i])));
   if(past)c.lineTo(px,Y(live));
   c.stroke()
  }
  c.fillStyle='#ffdb8aaa';c.fillRect(px-1,top-3,2,height+6);
  dot(px,Y(live),10,'#ffdb8a45');dot(px,Y(live),5,'#ffdd96');
  const y=top-18;
  text(stage,right,y,19,'#ffdd96',700);
  c.textAlign='left';dot(left+4,y-6,4,'#a9c7ff');
  text('TESS flux',left+18,y,19,'#bbd5ff',600);
  c.fillStyle=model;c.fillRect(left+139,y-8,23,3);
  text('Derived  '+live.toFixed(3)+'%',left+171,y,19,model,600);
  text('−'+half,left,bottom+27,16,'#bed3ea');
  c.textAlign='right';text('+'+half,right,bottom+27,16,'#bed3ea');
  c.textAlign='center';
  const time=Math.abs(minute)<.05?'0.0':(minute>0?'+':'')+minute.toFixed(1);
  text(time+' min from predicted mid-transit',X(.5),bottom+27,17,'#e0edff');
  text('NASA TESS / MAST   ·   Sector '+sector+'   ·   Cycle '+cycle+'   ·   '+rows.length+' samples',w/2,bottom+56,17,'#a7c1df');
  c.restore()
 }
 function render(c,w,h,a,t,titles,annotation){
  if(t<.26)return;
  const {name,host,planet,system,g,curve,peak,tess}=a,wide=w>=h,square=w===h;
  const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
  const intro=ease((t-.26)/.1),cross=ease((t-.49)/.13);
  const x0=w/2,y0=h*(wide?.45:.43),tau=Math.PI*2;
  const dot=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()};
  const text=(s,x,y,size,color='#ecf6ff',weight=400)=>{
   c.fillStyle=color;c.font=weight+' '+size+'px Inter, sans-serif';c.fillText(s,x,y,w-92)
  };
  c.save();c.globalAlpha=intro;c.textAlign='left';c.textBaseline='alphabetic';c.shadowBlur=0;
  const sky=c.createRadialGradient(x0,y0,0,x0,y0,h*.86);
  sky.addColorStop(0,'#18273c');sky.addColorStop(1,'#020511');c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=1;i<540;i++)dot((i*313.29)%w,(i*i*41.31)%h,.4+(i%13)*.055,'#d3e4ff63');
  if(cross<1){
   c.save();c.globalAlpha=intro*(1-ease((t-.48)/.10));
   const scale=Math.min(w*.415,h*.5)/system.extent*(.8+.45*ease((t-.26)/.34));
   c.translate(x0,y0);c.rotate(-.32+.22*ease((t-.26)/.36));c.lineWidth=1.6;
   const marks=[];
   for(const p of system.plotted){
    c.beginPath();c.strokeStyle=p===planet?'#88e9da':'#b8d3ff60';
    for(let i=0;i<=180;i++){
     const [x,y]=Orbits.ellipse(p,i/180*tau);
     c.lineTo(x*scale,y*scale*.51)
    }
    c.stroke();
    const days=(t-.26)*planet.period*2.25;
    const [x,y]=Orbits.position(p,days);
    marks.push({x:x*scale,y:y*scale*.51,p,days})
   }
   const info=PlanetPhysics.profile(planet);
   const draw=({p,x,y,days})=>{
    const chosen=p===planet,r=chosen?13:6,angle=Math.atan2(y,x);
    const env=PlanetPhysics.local(p,Orbits.position(p,days));
    const phase=-.86*y/Math.max(.0001,Math.hypot(x*.51,y));
    if(chosen&&info.mode){
     const prev=Orbits.position(p,days-.0003*p.period);
     PlanetPhysics.trace(c,p,x,y,r,angle,Math.atan2(prev[1]*scale*.51-y,prev[0]*scale-x),t,env.ratio,phase)
    }
    // The orbit is drawn at a fixed .51 squash, i.e. the Systems projection
    // with rotation 0 and cos(tilt) = .51; the spin axis follows it (task 032).
    Tours.world(c,p,x,y,r,t,phase,angle,env.temp,system.star,p.a/Math.sqrt(env.ratio),{rotation:0,tilt:Math.acos(.51)});
    if(chosen){c.strokeStyle='#98f2df';c.lineWidth=1.5;c.beginPath();c.arc(x,y,r+4,0,tau);c.stroke()}
   };
   marks.filter(m=>m.y<0).forEach(draw);
   // Fade out the small central disk before the close-up disk appears.
   c.save();c.globalAlpha*=1-ease((t-.47)/.055);
   Tours.sun(c,system.star,0,0,16,t*20);c.restore();
   marks.filter(m=>m.y>=0).forEach(draw);c.restore();
   if(info.mode){
    c.globalAlpha=intro*(1-ease((t-.46)/.12));
    text(name+'   /   '+info.status+(info.mode==='possible'?' (hypothesis, not detected) · no gas drawn':' · colour is illustration'),46,48,17,'#a2efdc')
   }
   if(titles){
    c.globalAlpha=intro*(1-ease((t-.47)/.065));
    text(host.name,46,h-148,38,'#ffffff',700);
    text((Math.hypot(...host.p)*3.26156).toFixed(1)+' light-years from the Sun   /   '+host.planets.length+' known planet'+(host.planets.length===1?'':'s'),46,h-110,21,'#bbd1e9');
    text('Illustration: orbital phases   ·   Bodies enlarged',46,h-72,16,'#93aecb')
   }
  }
  if(cross>0){
   c.globalAlpha=ease((t-.505)/.065);
   const duration=tess?tess.half/720:g.span;
   const u=Math.min(1,Math.max(0,(t-.59)/.41)),time=(u-.5)*duration,q=Photometry.at(g,time,false);
   const flux=Photometry.forceModel(g,time,false),R=(square?158:wide?183:216)*(.10+.90*cross),cy=y0+((square?291:wide?262:470)-y0)*cross;
   const halo=c.createRadialGradient(x0,cy,R-1,x0,cy,R*1.56);
   halo.addColorStop(0,'#f98f4066');halo.addColorStop(1,'#fb6a1d00');dot(x0,cy,R*1.56,halo);
   const star=c.createRadialGradient(x0,cy,0,x0,cy,R);
   for(let i=0;i<=32;i++){
    const z=i/32,b=1-g.u*(1-Math.sqrt(1-z*z));
    star.addColorStop(z,'rgb('+[255,202,128].map(v=>Math.round(v*b**.6)).join(',')+')')
   }
   dot(x0,cy,R,star);
   if(cross>.6){c.globalAlpha=ease((cross-.6)/.4);c.textAlign='left';text('Illustration: star surface',x0+R*.88,cy+R*.84,13,'#c9b8ff');c.globalAlpha=ease((t-.505)/.065)}
   if(q.front)dot(x0+q.x*R,cy+q.y*R,R*g.k,'#040613');
   c.globalAlpha=ease((t-.54)/.08);
   const stops=g.contacts.map(v=>v==null?null:.5+v*g.duration/g.unit/duration);
   const [first,second,,third,last]=stops;
   const stage=u<first?'Approach':u>last?'Departure':Math.abs(u-.5)<.012?'Conjunction':
     second==null||third==null?'Grazing transit':u<second?'Ingress':u>third?'Egress':'Full transit';
   if(titles){
    const alpha=c.globalAlpha;
    c.globalAlpha=cross;
    text(name,46,62,31,'#f9fbff',700);
    const reveal=ease((t-.535)/.11);
    c.globalAlpha=cross*reveal;
    text((annotation||(tess?'From Earth   /   Derived projection':'From Earth   /   Derived starlight')),46+24*(1-reveal),98,19,'#a4efdd');
    c.globalAlpha=alpha
   }
   if(tess){
    observedChart(c,w,h,a,u,flux,stage,dot,text);
    c.globalAlpha=intro;text('Derived transit: NASA Exoplanet Archive   /   Measured flux: TESS, MAST',46,h-38,14,'#9cafc4');
    c.restore();return
   }
   const left=wide&&!square?120:50,span=w-2*left,top=wide?532:880,height=wide?86:146;
   c.strokeStyle='#9ec2d145';c.lineWidth=1.3;
   for(let i=0;i<=2;i++){c.beginPath();c.moveTo(left,top+i*height/2);c.lineTo(w-left,top+i*height/2);c.stroke()}
   for(const live of [false,true]){
    const f=live?u:1;
    c.beginPath();c.strokeStyle=live?'#95ffea':'#98c6d367';c.lineWidth=live?3.4:2;
    for(let i=0;i<=360*f;i++)c.lineTo(left+i/360*span,top+height*curve[i]/peak);
    c.stroke()
   }
   const px=left+span*u,py=top+height*flux/peak;
   c.fillStyle='#ffe7a488';c.fillRect(px,top-6,1,height+12);dot(px,py,6,'#ffdf99');
   if(titles){
    c.globalAlpha=cross;
    const reveal=ease((t-.535)/.11);
    c.globalAlpha=cross*reveal;
    c.textAlign='right';text(stage,w-left,top-21,20,'#ffdf99',700);c.textAlign='left';
    for(const stop of stops){
     if(stop==null)continue;
     const distance=Math.abs(u-stop),pulse=1-ease(distance/.035);
     dot(left+span*stop,top-5,2+4*pulse,u>=stop?'#ffdf99':'#8fa5c5')
    }
    c.globalAlpha=cross;
    text('Light blocked    '+(100*flux).toFixed(3)+'%',left,top-21,21,'#99f0dd',700);
    text((Math.abs(time*1440)<.05?'0.0':(time>0?'+':'')+(time*1440).toFixed(1))+' min from conjunction',left,top+height+37,18,'#c4d9f1')
   }
  }
  c.globalAlpha=intro;text('NASA Exoplanet Archive   /   Derived orbits',46,h-38,14,'#9cafc4');c.restore()
 }
 return {catalog,scene,visit,sequence,render}
})();
