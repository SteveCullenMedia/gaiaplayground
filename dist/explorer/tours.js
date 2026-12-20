// Positions of host stars are in parsecs. The separate planetary camera uses
// Keplerian motion, a common illustrative plane and compressed orbit spacing.
const Tours=(()=>{
 let index,planets,loading;
 const position=(p,t)=>Orbits.position(p,p.period>0?(t%p.period+p.period)%p.period:t);
 const systems=new Map(),tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
 const ready=()=>loading||=Promise.all([get('hosts7.json'),get('planets.json')]).then(([a,b])=>{
  index=new Map(a.map(h=>[h.name,h]));planets=b;return index
 }).catch(e=>{loading=null;throw e});
 function system(name){
  if(!index?.has(name))return null;
  if(!systems.has(name))systems.set(name,Orbits.system(index.get(name),planets));
  return systems.get(name)
 }
 function create(names,portrait,square,fx,subject){
  if(!names.length||names.length>6||names.some(n=>!index.has(n)))throw Error('Choose one to six catalog stars.');
  const keys=[],n=names.length;
  keys.push(Cinema.key(0,-25,16,24,58));
  names.forEach((name,i)=>{
   const h=index.get(name);
   keys.push(Cinema.key((i+.29)/n,20+i*75,12,1.25,52,-3,0,h.p));
   keys.push(Cinema.key((i+.78)/n,50+i*75,21,.25,45,0,0,h.p));
   keys.push(Cinema.key((i+1)/n,74+i*75,9,Math.min(32,Math.max(5,h.d*.09)),56,3,0,h.p))
  });
  prepare(names);
  return {id:-3,name:n===1?names[0]+' · Flyby':names.join('|')===extremes.join('|')?'Extreme worlds':'Worlds around other suns',caption:'',keys,route:names.slice(),subject,fx:{Paths:true,Tracks:true,Gas:true,Text:true,Closeup:true,...fx},duration:n===1?15:n<4?30:n<6?45:60,portrait,square,titles:true,color:0,light:.9,size:1,hosts:false,trails:false}
 }
 const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const fade=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(6*x-15))};
 const rand=i=>{const n=sin(i*148.7+27.3)*13232.43;return n-Math.floor(n)};
 function halo(c,x,y,r,color,stops){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [at,a] of stops)g.addColorStop(at,'rgba('+color+','+a+')');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 // A small reusable orthographic mesh per resolution. Each pixel stores the
 // surface normal, longitude and latitude. Film time drives every effect so
 // seeking, previewing and exporting a frame give the same illumination.
 const spheres=new Map(),maps=new Map(),{sqrt,max,min,floor}=Math;
 function sphere(n){
  if(spheres.has(n))return spheres.get(n);
  const tile=document.createElement('canvas');tile.width=tile.height=n;
  const c=tile.getContext('2d'),image=c.createImageData(n,n);
  const normal=new Float32Array(n*n*5);
  for(let i=0;i<n*n;i++){
   const x=(i%n+.5)*2/n-1,y=(floor(i/n)+.5)*2/n-1,z=1-x*x-y*y;
   if(z<-2/n)continue;
   // Estimate fractional pixel coverage along the silhouette. Sample
   // just outside the geometric disk at the limb normal.
   const k=i*5,depth=sqrt(max(0,z));
   normal[k]=x;normal[k+1]=y;normal[k+2]=depth;
   normal[k+3]=Math.atan2(x,depth)/tau+.5;
   normal[k+4]=Math.asin(y)/Math.PI+.5;
   image.data[i*4+3]=255*min(1,.5+z*n*.25)
  }
  const s={tile,c,image,normal};spheres.set(n,s);return s
 }
 // Periodic value noise on a rotating equirectangular map. Surface features
 // are illustrative. Spot locations, spin and palette are not observations.
 // Derive illustration parameters once per immutable catalog body. Keep an
 // unclassified world neutral. The palette does not identify a composition.
 const looks=new WeakMap(),varying=new WeakMap();
 function look(p,kelvin){
  const local=Number.isFinite(kelvin)&&kelvin>0;
  const cache=local?varying:looks,cached=cache.get(p);
  if(cached&&(!local||cached.temp===kelvin))return cached;
  const profile=typeof PlanetPhysics!=='undefined'?PlanetPhysics.profile(p):null;
  const group=profile?.mode?.startsWith('dust')?'small':profile?.group||(p.r>=6?'giant':p.r>2?'neptune':p.r>0?'small':'unknown');
  const gas=group==='neptune'||group==='giant',small=group==='small';
  const temp=local?kelvin:profile?.temp||p.temp||(p.flux>0?278.3*p.flux**.25:0);
  const hot=temp?ramp((temp-900)/1350):0,white=temp?ramp((temp-2100)/1800):0;
  const frost=temp?ramp((310-temp)/175):0;
  // Favor a deep scattering limb for low gravity when both actual mass
  // and radius are supplied. No inference from a minimum or M-R mass.
  const massKnown=p.via==='Mass'&&!p.estimated&&p.mass>0&&p.r>0;
  const fluff=massKnown?ramp((1.7-p.mass/(p.r*p.r))/1.5):.35;
  const mix=(a,b,k)=>a.map((n,j)=>n+k*(b[j]-n));
  const base=gas?(group==='giant'?[223,180,142]:[112,192,223]):small?[196,161,134]:[163,173,191];
  const cold=gas?[126,184,215]:[169,197,219];
  const tint=mix(mix(base,cold,frost),gas?[229,132,82]:[166,100,72],hot);
  // Emission is enhanced for visibility. Equilibrium temperature scales
  // the effect, not an assertion about local temperature, lava or weather.
  const heat=(gas||small)?ramp((temp-1050)/1350):0;
  const result={group,gas,small,temp,fluff,heat,white,tint,hot};
  cache.set(p,result);return result
 }
 function surface(body,stellar){
  const style=stellar?null:look(body),gas=style?.gas;
  const id=(stellar?'sun/':style.group+'/')+body.name;
  if(maps.has(id))return maps.get(id);
  const seed=Array.from(id).reduce((s,ch)=>Math.imul(s+ch.charCodeAt(0),1009),41);
  const width=stellar?576:320,height=width/2,field=new Float32Array(width*height);
  function layer(nx,ny,weight){
   const grid=new Float32Array(nx*(ny+1));
   for(let i=0;i<grid.length;i++)grid[i]=rand(seed%10000+i+nx)*2-1;
   const weights=new Float32Array(width),columns=new Uint16Array(width);
   for(let i=0;i<width;i++){
    const u=i*nx/width;columns[i]=floor(u);weights[i]=ramp(u-columns[i])
   }
   const row=new Float32Array(nx+1);
   for(let j=0;j<height;j++){
    const v=j*ny/height,offset=floor(v)*nx,fy=ramp(v-floor(v));
    for(let i=0;i<nx;i++){
     const k=offset+i;row[i]=grid[k]+(grid[k+nx]-grid[k])*fy
    }
    row[nx]=row[0];
    for(let i=0;i<width;i++){
     const a=columns[i];
     field[j*width+i]+=weight*(row[a]+(row[a+1]-row[a])*weights[i])
    }
   }
  }
  layer(10,5,.15);layer(27,13,.095);
  if(stellar){
   // Active regions arise from a common large-scale field. A brighter
   // penumbra, darker central spot and finer convection travel together.
   layer(56,31,.052);
   for(let i=0;i<field.length;i++){
    const q=field[i];
    field[i]=q*.48-.16*ramp((-q-.125)*23)-.22*ramp((-q-.17)*31)
      +.09*ramp((q-.085)*15)
   }
   layer(110,57,.052);layer(225,111,.066);layer(446,223,.072)
  }else if(gas){
   // Disturb the jet streams around a pair of seeded vortices. Smooth
   // periodic warping avoids popping when a cloud crosses the map seam.
   layer(47,38,.056);
   const bands=style.group==='giant'?57+18*rand(seed):32+14*rand(seed);
   const vortices=[0,1].map(k=>[rand(seed+2*k+1),.5+(k?1:-1)*(.045+.14*rand(seed+k+4)),.036+.029*rand(seed-k)]);
   for(let i=0;i<field.length;i++){
    const lat=floor(i/width)/height,lon=(i%width)/width,u=tau*lon;
    let jet=lat+.018*field[i]+.006*sin(3*u+lat*16+field[i]*5),storm=0;
    for(let j=0;j<2;j++){
     const [cx,cy,size]=vortices[j];
     let dx=lon-cx;dx-=Math.round(dx);dx=dx*1.18/size;
     const dy=(lat-cy)/size,d=dx*dx+dy*dy;
     if(d>=2.25)continue;
     const w=ramp(1-d/2.25),turn=(j?1:-1)*w*2.7;
     jet+=size*(dx*sin(turn)+dy*(cos(turn)-1));
     storm+=w*(.17*sin(d*10+dx*4+field[i]*15)-.065)
    }
    const zone=jet*bands+seed%11;
    field[i]=field[i]*.87+storm+.114*sin(zone)+.076*cos(zone*2.13)
     +.044*sin(zone*3.75+sin(u*5))+.035*cos(zone*5.16+field[i]*3)
   }
   layer(48,129,.042);layer(121,127,.036);layer(247,151,.016)
  }else if(style.small){
   layer(64,34,.126);layer(143,74,.091);layer(292,143,.050);
   // Irregular relief at two scales. Bake small rim and basin features
   // into the height field, then use the lighting vector for shading.
   for(let i=0;i<155;i++){
    const cx=rand(seed+i)*width,cy=(.14+.72*rand(seed-i))*height;
    const radius=1.5+rand(seed+i+300)**4*8;
    const stretch=1/sin(cy*Math.PI/height);
    for(let y=max(0,floor(cy-radius*1.4));y<min(height,cy+radius*1.4);y++)
     for(let x=floor(cx-radius*1.4*stretch);x<cx+radius*1.4*stretch;x++){
      const j=y*width+(x+width)%width;
      const d=sqrt(((x-cx)/stretch)**2+(y-cy)**2)/radius+field[j]*.15;
      field[j]+=.075*max(0,1-5*Math.abs(d-.95))-.11*ramp((.93-d)*4)
     }
   }
  }
  const map={field,width,height};
  if(maps.size>=24)maps.delete(maps.keys().next().value);
  maps.set(id,map);return map
 }
 // Generate later systems' textures between frames. Seeking and export
 // always compute missing textures synchronously, independent of timing.
 let pending;
 function prepare(names){
  if(typeof requestIdleCallback!=='function')return;
  const queue=names.flatMap(name=>{
   const model=system(name);return [model.star,...model.plotted]
  });
  pending=queue;
  function next(){
   if(pending!==queue)return;
   const body=queue.shift();
   surface(body,!!body.star);
   if(queue.length)requestIdleCallback(next)
  }
  requestIdleCallback(next)
 }
 function disk(p,r,t,stellar,phase=0,light=0,kelvin){
  const n=stellar?(r<28?96:384):r>55?256:r>29?144:r>12?72:32;
  const mesh=sphere(n),{image,normal,c,tile}=mesh,out=image.data;
  if(mesh.last===p&&mesh.time===t&&mesh.phase===phase&&mesh.light===light&&mesh.kelvin===kelvin)return tile;
  mesh.last=p;mesh.time=t;mesh.phase=phase;mesh.light=light;mesh.kelvin=kelvin;
  const {field,width,height}=surface(p,stellar);
  const style=stellar?null:look(p,kelvin),gas=style?.gas;
  // Spin is an artistic drift, continuous across zero and backward seeks.
  const spin=((stellar?.12:gas?.39:.23)*t%1+1)%1,az=sqrt(max(0,1-phase*phase));
  const lx=-az*cos(light),ly=-az*sin(light);
  const T=clamp((p.temp||5600)/100,18,300);
  const [red,green,blue]=stellar?
   [T<=66?255:329.7*(T-60)**(-.133),T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755),T>=66?255:138.52*Math.log(T-10)-305]:
   style.tint;
  const hot=style?.hot,heat=style?.heat,white=style?.white;
  const rimPower=gas?122+style.fluff*110:0;
  const reflection=gas?1-.43*heat:1;
  const convection=stellar?1-.57*ramp((T-57)/30):1;
  for(let i=0,k=0;i<out.length;i+=4,k+=5){
   if(!out[i+3])continue;
   const x=normal[k],y=normal[k+1],z=normal[k+2];
   const u=(normal[k+3]+spin)*width,ix=floor(u),v=normal[k+4]*(height-1);
   const iy=min(height-2,floor(v)),j=iy*width+ix%width,q=(ix+1)%width+iy*width;
   const a=field[j],b=field[q],d=field[j+width],e=field[q+width];
   const g=a+(b-a)*(u-ix),grain=g+(d+(e-d)*(u-ix)-g)*(v-iy);
   if(stellar){
    // Preserve structure in the highlights with a gentle shoulder.
    const l=(.48+.53*z)*(1+grain*convection),intensity=l-.66*max(0,l-.87);
    const white=max(0,l-.95)*54;
    out[i]=red*intensity+white;out[i+1]=green*intensity+white;
    out[i+2]=max(22,blue)*intensity+white
   }else{
    // Shade relief only on the illuminated hemisphere. Keep the phase
    // continuous through the terminator, even for silhouettes.
    const incidence=x*lx+y*ly+z*phase,lit=max(0,incidence);
    const slope=((b-a)*(1-v+iy)+(e-d)*(v-iy))*lx+((d-a)*(1-u+ix)+(e-b)*(u-ix))*ly;
    const amount=.022+reflection*sqrt(lit)*max(.12,.92+grain+(gas?0:slope*1.38));
    const limb=1-z,rim=rimPower*limb*limb*limb*ramp((incidence+.24)*3.6);
    // Let swirling, high cloud belts wash toward cream. At high heat, a
    // warm broad dayside and a faint nightside replace the cold crescent.
    const cloud=gas?ramp((grain-.035)*4)*amount:0;
    let glow=0;
    if(heat>0){
     const day=ramp((incidence+.24)*.92);
     const cracks=gas?.35+grain*.28:.26+.93*ramp((.043-Math.abs(grain+.037))*26);
     glow=heat*(.12+white*.14+.67*day)*(.62+cracks)*(.74+.26*z)
    }
    out[i]=red*amount+cloud*28+(.48+.52*hot)*rim+205*glow;
    out[i+1]=green*amount+cloud*38+(.78-.12*hot)*rim+(66+112*white)*glow;
    out[i+2]=blue*amount+cloud*53+(1-.62*hot)*rim+(14+111*white)*glow
   }
  }
  c.putImageData(image,0,0);
  return tile
 }
 function world(c,p,x,y,r,t=0,phase=0,light=0,kelvin){
  if(!(r>0))return;
  const style=look(p,kelvin);
  c.save();c.translate(x,y);
  if(r>7&&(style.gas||style.heat>.03)){
   c.save();c.rotate(light);c.globalCompositeOperation='lighter';
   // Scale and tint the illustrative scattering rim. Offset it toward
   // the star and weaken it when we mainly see the planet's dark side.
   const shift=-r*.055*sqrt(max(0,1-phase*phase));
   const extent=1+(style.gas?.022+.065*style.fluff:.012)+.075*style.heat;
   const haze=c.createRadialGradient(shift,0,r*.90,shift,0,r*extent);
   const rgb=style.heat>.65?'255,144,72':style.hot>.20?'255,192,133':'122,198,255';
   const opacity=(style.gas?.55:.13+.24*style.heat)*(.77+.23*phase);
   haze.addColorStop(0,'rgba('+rgb+','+opacity+')');haze.addColorStop(.45,'rgba('+rgb+','+opacity*.45+')');haze.addColorStop(1,'rgba('+rgb+',0)');
   c.fillStyle=haze;c.fillRect(-r*1.24,-r*1.24,r*2.48,r*2.48);c.restore()
  }
  c.drawImage(disk(p,r,t,false,phase,light,kelvin),-r,-r,2*r,2*r);c.restore()
 }
 function sun(c,p,x,y,r,t=0){
  if(!(r>0))return;
  const color=!p.temp?'255,222,181':p.temp>7200?'150,201,255':p.temp>4600?'255,186,91':'255,97,44';
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.shadowBlur=0;
  halo(c,0,0,r*5,color,[[0,.60],[.18,.33],[.26,.16],[.55,.044],[1,0]]);
  halo(c,0,0,r*1.6,color,[[0,.95],[.6,.69],[.64,.4],[.72,.12],[1,0]]);
  c.lineCap='round';
  // Less visible granulation and fewer loop-like features in the hot
  // stellar palette. Vary the feature placement from system to system.
  const activity=p.temp?1-.85*ramp((p.temp-5600)/2300):1;
  const orientation=rand(Array.from(p.name||'').reduce((s,ch)=>Math.imul(s+ch.charCodeAt(0),1009),41))*tau;
  for(let i=0;i<(r>20?82:15);i++){
   const a=orientation+i*2.4+t*.06,len=r*(1+rand(i)**4*(.43+.11*sin(t*8+i))),b=a+.06+.15*rand(i+84);
   c.beginPath();c.moveTo(.94*r*cos(a),.94*r*sin(a));c.quadraticCurveTo(len*cos(a),len*sin(a),r*.98*cos(b),r*.98*sin(b));c.lineWidth=.5+rand(4*i)*1.4;c.strokeStyle='rgba('+color+','+(.036+.14*rand(i+8))+')';c.stroke()
  }
  for(let group=0;r>20&&group<5;group++){
   const a=orientation+rand(group*9+37)*tau+t*.16;
   for(let j=0;j<9;j++){
    const sweep=.12+.13*rand(group+7)+.02*j/9,rise=r*(1.17+.12*rand(group)+.09*j/9+.03*sin(t*13+group));
    c.beginPath();c.moveTo(.96*r*cos(a),.96*r*sin(a));c.bezierCurveTo(rise*cos(a-.08),rise*sin(a-.08),rise*cos(a+sweep+.09),rise*sin(a+sweep+.09),.97*r*cos(a+sweep),.97*r*sin(a+sweep));
    c.strokeStyle='rgba('+color+','+((.021+.081*rand(j+group))*activity)+')';c.lineWidth=.45+.6*rand(j);c.stroke()
   }
  }
  c.globalCompositeOperation='source-over';
  c.drawImage(disk(p,r,t,true),-r,-r,r*2,r*2);
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle='rgba('+color+',.81)';c.lineWidth=max(.65,r*.006);c.stroke();
  c.restore()
 }
 const extremes=['WASP-121','K2-22','55 Cnc','HD 80606'];
 function featured(f,i){
  const model=system(f.route[i]);
  return model&&PlanetPhysics.focus(model,f.featured?.[i]||f.subject)
 }
 function fact(model,lead,gas){
  if(gas)return lead.name+'  ·  '+PlanetPhysics.caption(lead);
  if(!lead)return model.planets.length+' catalog planets  ·  orbital distances unavailable';
  const info=PlanetPhysics.profile(lead);
  if(info.ratio||info.heat)return lead.name+'  ·  '+PlanetPhysics.caption(lead,false);
  if(model.star.name==='TRAPPIST-1')return 'Seven worlds  ·  '+lead.name+' orbits in '+lead.period.toFixed(2)+' days';
  const period=lead.period>0?(lead.period<1?(lead.period*24).toFixed(1)+' h':lead.period.toFixed(2)+' days'):'period unknown';
  return lead.name+'   /   '+(lead.periodDerived?'est. ':'')+period+'   /   '+(lead.derived?'est. ':'')+Number(lead.a.toPrecision(3))+' AU'+(lead.temp?'   /   '+Math.round(lead.temp)+' K equilibrium':'')
 }
 function render(c,w,h,f,t,titles){
  const n=f.route.length,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,name=f.route[i],model=system(name);
  if(!model)return;
  const a=fade(u/.275)*fade((1-u)/.24),fx=f.fx,short=Math.min(w,h),m=model.plotted;
  const focus=featured(f,i),meta=focus&&PlanetPhysics.profile(focus),gas=fx.Gas&&meta?.mode,single=m.length===1;
  // A continuous tracking shot, independent of atan2's branch cut. Framing
  // follows the selected orbit rather than assuming the first planet.
  const close=ramp((u-.36)/.38)*ramp((1-u)/.22),jFocus=m.indexOf(focus);
  // Center a highly eccentric encounter near periastron. Slow the
  // simulated clock uniformly through this short part of the orbit.
  const days=focus?.ecc>=.5&&focus.period?
   focus.period*((1-focus.phase/tau)+.36*(u-.59)*Math.max(.015,(1-focus.ecc)**1.5)*2):
   (focus?.period||1)*(.36*u+.06);
  const lead=focus?position(focus,days):[0,0],phi=Math.atan2(lead[1],lead[0]);
  const angle=-phi-.81+1.66*ramp((u-.24)/.65);
  const tilt=.33+.15*sin(u*3.1),inclination=sqrt(1-tilt*tilt);
  // A single tracking camera dollies towards the focus planet, then
  // pulls back. Both modes share an identical orbit and elapsed time.
  const push=focus&&fx.Closeup!==false?ramp((u-.24)/.34)*ramp((.945-u)/.215):0;
  // Dissolve through the underlying Gaia sky between stops. Recede
  // continuously on departure, without altering any authored keyframes.
  const arrival=.04+.96*fade(u/.365)*fade((1-u)/.26);
  const zoom=arrival*(1+close*(single?.27:1.22));
  const span=min(w*(single?.49:.47),short*.785);
  const lane=j=>single||j<0?1:.34+.66*j/max(1,m.length-1);
  const radius=focus?Math.hypot(...lead)/focus.a:1;
  const progress=single?.85:close;
  const targetLane=lane(jFocus)*radius;
  // The orbit compression and tracking range vary smoothly around
  // eccentric paths. Ease secondary bodies away from the shot's center.
  const tracking=progress+(1-progress)*push;
  const factor=span*arrival*((1-tracking)/max(1,targetLane)+tracking/max(.01,targetLane));
  const zFocus=sin(phi+angle)*factor*targetLane;
  const perspective=z=>1/(1-min(.72,z*inclination/(short*5)));
  const dFocus=perspective(zFocus);
  const x=w*.5-cos(phi+angle)*factor*targetLane*dFocus*(single?.5:.375+.125*close);
  const y=h*.425+zFocus*tilt*dFocus*.42;
  const rStar=short*((single?(w>h?.144:.126):.066)*zoom*(1-.38*push)+.044*push);
  const project=(vec,p,j)=>{
   const [xx,yy]=vec,r=factor*lane(j)/p.a;
   const z=r*(xx*sin(angle)+yy*cos(angle)),d=perspective(z);
   return [x+r*(xx*cos(angle)-yy*sin(angle))*d,y-z*tilt*d,z*inclination,d]
  };
  c.save();c.shadowBlur=0;c.globalAlpha=a*.70;c.fillStyle='#020615';c.fillRect(0,0,w,h);c.globalAlpha=a;
  const planetsOnScreen=[];
  if(a>.001){
   c.globalAlpha=a*(1-.69*push);
   for(let j=0;j<m.length;j++){
    const p=m[j],pt=project(position(p,days),p,j);
    if(fx.Paths){
     c.beginPath();
     for(let k=0;k<=160;k++){const [xx,yy]=project(Orbits.ellipse(p,tau*k/160),p,j);if(!k)c.moveTo(xx,yy);else c.lineTo(xx,yy)}
     c.lineWidth=1.25;c.strokeStyle='rgba(175,207,240,.37)';c.stroke()
    }
    if(fx.Tracks&&p.period>0){
     // Use a shared lookback in simulated days. Outer worlds no longer
     // appear as fast as the innermost world. Avoid drawing multiple laps.
     const tail=min(.16*p.period,.24*(focus?.period||p.period));
     let prev=pt;c.lineCap='round';
     for(let k=1;k<=46;k++){
      const now=project(position(p,days-tail*k/46),p,j);
      c.lineWidth=.55+2.4*(1-k/46);c.strokeStyle='rgba(126,247,235,'+(.9*(1-k/46))+')';c.beginPath();c.moveTo(prev[0],prev[1]);c.lineTo(now[0],now[1]);c.stroke();prev=now
     }
    }
    planetsOnScreen.push({pt,p})
   }
   const size=(p,d)=>{
    const hero=p===focus,base=short*zoom*(single?.061:(hero?.023:.010)+min(.014,sqrt(p.r||1)*.004))*d;
    const target=short*(w>h?.172:.135+.012*w/h)*d;
    return hero?base+(target-base)*push:base
   };
   const target=planetsOnScreen[jFocus]?.pt;
   const used=[];const drawOrb=({pt:[px,py,z,d],p})=>{
    const hero=p===focus;
    const r=size(p,d);
    // The compressed lanes can put other worlds in front of the subject.
    // Dissolve them during the close shot instead of implying a transit.
    let opacity=1;
    if(!hero&&target){
     const gap=Math.hypot(target[0]-px,target[1]-py)-r-size(focus,dFocus);
     opacity=(1-.60*push)*(1-ramp(push*2)*ramp(1-gap/(short*.09)))
    }
    c.globalAlpha=a*opacity;
    if(opacity<.001)return;
    if(px<-r||py<-r||px>w+r||py>h+r)return;
    const light=Math.atan2(py-y,px-x);
    const local=PlanetPhysics.local(p,position(p,days));
    if(hero&&gas){
     const prev=project(position(p,days-.0003*(p.period||0)),p,m.indexOf(p));
     PlanetPhysics.trace(c,p,px,py,r,light,Math.atan2(prev[1]-py,prev[0]-px),u,local.ratio)
    }
    const phase=-z/max(.1,Math.hypot((px-x)/d,(py-y)/d,z));
    world(c,p,px,py,r,u,phase,light,local.temp);
    if(fx.Text&&py-r>83&&py<h-175&&px>68&&px<w-68&&!used.some(([a,b])=>Math.abs(px-a)<138&&Math.abs(py-r-b)<31)){
     c.globalAlpha*=hero?1:ramp((opacity-.42)/.38);
     used.push([px,py-r]);
     c.font='600 '+(hero?20:16)+'px Inter';c.textAlign='center';c.fillStyle=hero?'#aeffed':'#d9e9ff';c.fillText(p.name,px,py-r-13)
    }
   };
   planetsOnScreen.sort((a,b)=>a.pt[2]-b.pt[2]);
   planetsOnScreen.filter(o=>o.pt[2]<0).forEach(drawOrb);
   c.globalAlpha=a;sun(c,model.star,x,y,rStar,u);
   planetsOnScreen.filter(o=>o.pt[2]>=0).forEach(drawOrb)
  }
  c.globalAlpha=(i===0?1:fade(u/.135))*(i===n-1?1:fade((1-u)/.135));c.textAlign='left';
  if(titles){
   const g=c.createLinearGradient(0,h-230,0,h);g.addColorStop(0,'#02061200');g.addColorStop(.53,'#010512a6');g.addColorStop(1,'#010512ed');c.fillStyle=g;c.fillRect(0,h-230,w,230);
   c.font='700 17px Inter';c.fillStyle='#91f2dc';c.fillText('SYSTEM  '+(i+1)+' / '+n+'     ·     '+(Math.hypot(...index.get(name).p)*3.26156).toFixed(1)+' LIGHT-YEARS FROM THE SUN',38,h-161);
   c.font='700 46px Inter';c.fillStyle='#fff';c.fillText(name,36,h-107,w-76);
   c.font='22px Inter';c.fillStyle='#dbebff';c.fillText(fact(model,focus,gas),38,h-70,w-76)
  }
  if(a>.02){c.globalAlpha=a;c.font='600 16px Inter';c.fillStyle='#cadaee';c.fillText('ILLUSTRATION   /   Enlarged bodies · compressed orbits'+(gas?' · '+meta.status+' · false color':''),34,38,w-68)}
  c.restore()
 }
 return {ready,system,create,render,sun,world,disk,featured,extremes}
})();
