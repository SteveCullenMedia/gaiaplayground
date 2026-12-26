// Positions of host stars are in parsecs. The separate planetary camera uses
// Keplerian motion, a common illustrative plane and compressed orbit spacing.
const Tours=(()=>{
 // Reduced motion freezes the GPU path's flares and pulsation at a
 // representative phase (star-gl.js); read once, so a session is stable.
 let reducedMotion=false;
 try{reducedMotion=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches}catch{}
 let index,planets,loading;
 const position=(p,t)=>Orbits.position(p,p.period>0?(t%p.period+p.period)%p.period:t);
 const systems=new Map(),tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
 const ready=()=>loading||=Promise.all([get('hosts7.json'),get('planets.json')]).then(([a,b])=>{
  index=new Map(a.map(h=>[h.name,h]));planets=b;
  // One classification for every caller, with or without a radius.
  if(typeof StellarClass!=='undefined')StellarClass.use({host:name=>{
   const h=index.get(name);if(!h)return null;
   const ps=h.planets.map(n=>planets[n]).filter(Boolean),first=k=>ps.find(q=>q[k]>0)?.[k];
   return {rs:first('rs'),ms:first('ms'),temp:h.temp||first('ts')}
  }});
  return index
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
  return {id:-3,name:n===1?names[0]+' · Flyby':names.join('|')===extremes.join('|')?'Extreme worlds':'Worlds around other suns',caption:'',keys,route:names.slice(),subject,fx:{Paths:true,Tracks:true,Gas:true,Text:true,Closeup:true,Field:!!(typeof Activity!=='undefined'&&Activity.overlay),...fx},duration:n===1?15:n<4?30:n<6?45:60,portrait,square,titles:true,color:0,light:.9,size:1,hosts:false,trails:false}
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
  const normal=new Float32Array(n*n*5),invCos=new Float32Array(n),flow=new Float32Array(n);
  for(let y=0;y<n;y++){
   const lat=(y+.5)*2/n-1;
   invCos[y]=1/sqrt(1-lat*lat)
  }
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
  // uv0 keeps the screen-pole UVs so a planet drawn without a frame after a
  // tilted one gets exactly today's mapping back (planetUV).
  const uv0=new Float32Array(2*n*n);for(let i=0;i<n*n;i++){uv0[2*i]=normal[i*5+3];uv0[2*i+1]=normal[i*5+4]}
  const s={tile,c,image,normal,invCos,flow,uv0};spheres.set(n,s);return s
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
 // A visual model for radiative envelopes, observed pulsators and measured
 // rapid rotators. Space photometry detects variability, not a resolved
 // map. These traveling brightness patterns exaggerate contrast and speed.
 // StellarClass (stellar-class.js) decides the regime once per host.
 function hotSurface(body){
  return typeof StellarClass!=='undefined'&&StellarClass.of(body).waves
 }
 function waveMap(field,width,height,noise){
  // Two superposed wave fields with independent phases. Sample on a unit
  // sphere so traveling fronts match across the seam and converge at poles.
  // Bake the phase pairs once, then animate by rotating the pairs in time.
  const a=new Float32Array(field.length),b=new Float32Array(field.length);
  const c=new Int8Array(field.length),d=new Int8Array(field.length);
  const phase=noise()*tau,phase2=noise()*tau;
  const X=new Float32Array(width),Z=new Float32Array(width);
  for(let i=0;i<width;i++){
   const lon=(i/width-.5)*tau;X[i]=sin(lon);Z[i]=cos(lon)
  }
  for(let j=0;j<height;j++){
   const lat=(j/(height-1)-.5)*Math.PI,y=sin(lat),span=cos(lat);
   for(let i=0;i<width;i++){
    const k=j*width+i,x=span*X[i],z=span*Z[i],warp=field[k]*span;
    field[k]=warp+.085*(noise()-.5)*span;
    const u=8*x+5*y-6*z+phase+warp*2,v=13*z-9*y-4*x+phase2-warp;
    const s=23*y+12*x+9*z+2*sin(u)+warp*3,h=27*x-19*z+10*y+sin(v)+warp*5;
    a[k]=.068*cos(u)+.045*cos(v);b[k]=.068*sin(u)+.045*sin(v);
    c[k]=68*cos(s)+44*cos(h);d[k]=68*sin(s)+44*sin(h)
   }
  }
  return {a,b,c,d}
 }
 // A time-lapse composite of the photosphere and normally faint layers.
 // TRAPPIST-1 flares frequently in K2 data (Vida et al. 2017, doi:10.3847/1538-4357/aa6f05).
 // Temperature guides the palette and contrast. The magnetic geometry,
 // rotation rate, event times and spot sizes are illustrative throughout.
 function stellarMap(body,field,width,height,seed,noise){
  const kind=StellarClass.of(body),hot=kind.heat,active=kind.active;
  const strength=active?1:kind.temp?(.5+.25*noise())*(1-.97*hot):.31;
  const spin=(.006+.003*noise())*(active?1.25:1);
  // Task 026: the class rate above is the default; spinner() swaps in a measured period when HostParams has one.
  // Spin axis assumed aligned with the orbit normal: no measured obliquity
  // is applied yet. The draw is kept so every seeded surface stays the same.
  noise();const tilt=0;
  const regions=[];
  if(kind.waves){
   // Gravity darkening only for rapid rotators with a measured, cited
   // signature (StellarClass.RAPID), preserving catalog radii.
   const rapid=kind.rapid;
   return spinner(body,spin*(rapid?3.5:1.8),{strength:0,tilt,regions,hot,active,
    rapid,waves:true,...waveMap(field,width,height,noise)})
  }
  if(kind.compact){
   // White dwarfs and hot subdwarfs: no granulation, spots or loops.
   for(let i=0;i<field.length;i++)field[i]*=.2;
   const none=new Float32Array(field.length);
   return spinner(body,spin,{strength:0,tilt,regions,a:none,b:none,hot,active,compact:true})
  }
  // Paired magnetic footpoints on a sphere. The same positions drive the
  // baked umbrae, bright plage, three-dimensional arcs and flare kernels.
  // Task 029: every random draw happens first, in the task 020 order, so
  // the regions are unchanged; Activity then solves the spot size for a
  // measured coverage (1 = class default) before anything is baked.
  const feet=[];
  for(let i=0;i<18;i++){
   const anchor=i<2,band=i>=3&&i<=6,sign=i?1:-1;
   let lon=anchor?sign*(1.49+.12*noise()):i===2?.61*sin(seed):tau*noise();
   if(band)lon=[1,5,7,11][i-3]*Math.PI/6+.094*cos(seed+i);
   if(i===1&&!active)lon+=.39*sin(seed);
   let lat=anchor?sign*(.24+.45*noise()):i===2?.51*cos(seed):1.75*(noise()-.5);
   if(i===1&&cos(seed)>0&&!active)lat=-lat*.7;
   const angle=anchor?1.09+.91*noise():band?1.36+.42*cos(seed*i):tau*noise();
   const spread=anchor?.15+.065*noise():i===2?.087:band?.13+.033*noise():.028+.092*noise();
   const high=(anchor?1.24+.51*noise():band?1.32+.42*noise():.68+.72*noise())*spread*(.52+.48*strength);
   const radius=(anchor?.048:i===2?.054:.017+.028*noise())*(.53+.5*strength);
   const region={lon,lat,angle,spread,high,radius,phase:noise()*tau,age:noise(),skew:noise()-.5};
   regions.push(region);
   for(const side of [-1,1]){
    const q=cos(spread),b=side*sin(spread);
    const latitude=Math.asin(q*sin(lat)+b*cos(lat)*sin(angle));
    const longitude=lon+Math.atan2(b*cos(angle),q*cos(lat)-b*sin(lat)*sin(angle));
    feet.push({lat:latitude,lon:longitude,s:radius*(.62+.55*noise())})
   }
  }
  const act=typeof Activity!=='undefined'?Activity.spots(body):null,mask=new Uint8Array(field.length);
  // Longitude wraps at the map seam. Use the stellar latitude to preserve
  // angular size at higher latitudes, and break round edges with local noise.
  // into: the array painted (a scratch copy while sizing measured spots).
  const paint=(grow,into)=>{
   mask.fill(0);
   for(const f of feet){
    const centerX=(f.lon/tau+.5)*width,centerY=(f.lat/Math.PI+.5)*(height-1);
    const size=f.s*grow*width/tau,stretch=1/cos(f.lat);
    const X=grow>1?min(width/2,3.3*size*stretch):3.3*size*stretch,Y=3.3*size;
    for(let j=max(0,floor(centerY-Y));j<min(height,centerY+Y);j++)
     for(let k=floor(centerX-X);k<centerX+X;k++){
      const n=j*width+(k+width)%width;
      const dx=(k-centerX)/stretch,dy=j-centerY,mottle=into[n];
      const d=sqrt(dx*dx+dy*dy)/size*(1+.8*mottle)+mottle*.78;
      if(d<1.35)mask[n]=1;
      const patch=ramp(1.47-.54*d)*(.29+1.52*max(0,mottle))+.29*ramp(1-2*Math.abs(d-1.18));
      into[n]+=strength*(patch-.64*ramp((1.35-d)*3)-.62*ramp((.78-d)*6))
     }
   }
   return act?Activity.coverage(mask,width,height):0
  };
  let grow=1;
  if(act?.fill>0){
   // Start from the exact spherical-cap answer, then match the baked mask
   // itself (mottled edges, seam stretch) by bisection. No random draws.
   const g=Activity.solve(feet,act.fill);let lo=g*.7,hi=g*2;
   const scratch=new Float32Array(field.length);
   for(let n=0;n<9;n++){const m=(lo+hi)/2;scratch.set(field);if(paint(m,scratch)<act.fill)lo=m;else hi=m}
   grow=(lo+hi)/2
  }
  const drawn=paint(grow,field);
  // Weighted Voronoi granules, with cool intergranular lanes. Each cell
  // has a pair of phase coefficients so convection remains seekable.
  const near=new Float32Array(field.length).fill(200),far=near.slice();
  const a=new Float32Array(field.length),b=new Float32Array(field.length);
  for(let i=0;i<field.length/12;i++){
   const x=noise()*width,y=noise()*height,f=.72+.57*noise(),phase=noise()*tau;
   const C=cos(phase),S=sin(phase);
   for(let j=max(0,floor(y-6));j<min(height,y+6);j++){
    const dy=(j-y)**2;
    for(let k=floor(x-6);k<x+6;k++){
     const d=f*(dy+(k-x)**2),n=j*width+(k+width)%width;
     if(d<near[n]){far[n]=near[n];near[n]=d;a[n]=C;b[n]=S}
     else if(d<far[n])far[n]=d
    }
   }
  }
  for(let i=0;i<field.length;i++){
   const cell=ramp((sqrt(far[i])-sqrt(near[i]))*.91);
   const weight=(.02+.118*cell)*ramp((field[i]+.79)*2);
   a[i]*=weight;b[i]*=weight;
   field[i]+=.35*(cell-.44)+.09*(noise()-.5)
  }
  // Task 033: a measured T_spot sets the umbra's darkest value (Planck ratio, activity.js).
  const spotFloor=act?.fill>0?Activity.floor(body):null;let clamped=0;
  if(spotFloor!=null)for(let i=0;i<field.length;i++)if(field[i]<spotFloor){field[i]=spotFloor;clamped++}
  return spinner(body,spin,{strength,tilt,regions,a,b,hot,active,spotScale:grow,spotCoverage:act?drawn:null,spotFloor,spotClamped:clamped})
 }
 // ---- Visible rotation (task 026) --------------------------------------------
 // Star surfaces turn on the app's star clock (seconds, not simulated days).
 // The class defaults (0.006-0.011 turns per second) put a Sun-like 25.4 d
 // rotator at about one turn in two minutes, so that clock runs at about
 // 4.5 hours per second: STAR_DAYS_PER_SECOND. Where HostParams has a measured
 // rotation period, photosphere.spin is that period on the same clock, so the
 // surface, spots, arcades, prominences, flare kernels and the GPU texture
 // (every one reads photosphere.spin) stay locked together. Very fast
 // rotators are capped at SPIN_MAX turns per second (said in the note).
 // Unmeasured stars keep the class default, labelled illustrative.
 // Never touches photometry, radii, positions or orbital timing.
 const STAR_DAYS_PER_SECOND=.1875,SPIN_MAX=.5;
 function rotationOf(body){
  const prot=typeof StellarClass!=='undefined'?StellarClass.of(body)?.prot:null;
  if(!(prot>0))return null;
  const rate=STAR_DAYS_PER_SECOND/prot;
  return {prot,spin:Math.min(SPIN_MAX,rate),capped:rate>SPIN_MAX}
 }
 function spinner(body,base,o){
  let key=-1,value=null;
  // Re-read only when the hosts file has been applied (idle frame or a film's settle).
  const now=()=>{const k=typeof HostParams!=='undefined'&&HostParams.applied('hosts')?1:0;if(k!==key){key=k;value=rotationOf(body)}return value};
  return Object.defineProperties(o,{
   spin:{get:()=>now()?.spin??base,enumerable:true},
   spinBase:{value:base},
   rotation:{get:now,enumerable:false}
  })
 }
 function surface(body,stellar){
  const style=stellar?null:look(body),gas=style?.gas;
  const id=(stellar?'sun/':style.group+'/')+body.name+(stellar?'/'+(body.temp||0)+(hotSurface(body)?'/wave':StellarClass.of(body).compact?'/compact':''):'');
  if(maps.has(id))return maps.get(id);
  const seed=Array.from(id).reduce((s,ch)=>Math.imul(s+ch.charCodeAt(0),1009),41);
  let photosphere;
  const width=stellar?768:448,height=width/2,field=new Float32Array(width*height);
  const bands=gas?(style.group==='giant'?57+18*rand(seed):32+14*rand(seed)):0;
  // Integer noise for reproducible fine detail without a transcendental
  // function call at every texel. Each body gets an independent sequence.
  let state=seed||1;
  function noise(){
   state^=state<<13;state^=state>>>17;state^=state<<5;
   return (state>>>0)/4294967296
  }
  function layer(nx,ny,weight){
   const grid=new Float32Array(nx*(ny+1));
   for(let i=0;i<grid.length;i++)grid[i]=noise()*2-1;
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
   layer(56,31,.083);layer(141,73,.079);layer(331,172,.093);
   for(let i=0;i<field.length;i++){
    const q=field[i];field[i]=q*.51+.115*ramp((q-.052)*9)
   }
   photosphere=stellarMap(body,field,width,height,seed,noise);
  }else if(gas){
   // Disturb the jet streams around a pair of seeded vortices. Smooth
   // periodic warping avoids popping when a cloud crosses the map seam.
   layer(47,38,.064);layer(94,61,.042);layer(188,119,.021);
   const weather=Math.imul(seed,1000003);
   const vortices=Array.from({length:8},(_,k)=>[rand(weather+2*k+1),.5+(k%2?1:-1)*(.045+.21*rand(weather+k+4)),k<2?.046+.025*rand(weather-k):.014+.02*rand(weather-k)]);
   for(let i=0;i<field.length;i++){
    const lat=floor(i/width)/height,lon=(i%width)/width,u=tau*lon;
    let jet=lat+.047*field[i]+.008*sin(3*u+lat*16+field[i]*7),storm=0;
    for(let j=0;j<vortices.length;j++){
     const v=vortices[j],size=v[2],dy=(lat-v[1])/size;
     if(Math.abs(dy)>1.5)continue;
     const cx=v[0];
     let dx=lon-cx;dx-=Math.round(dx);dx=dx*1.18/size;
     const d=dx*dx+dy*dy;
     if(d>=2.25)continue;
     const w=ramp(1-d/2.25),turn=(j%2?1:-1)*w*4.6;
     const curl=dx*sin(turn)+dy*cos(turn);
     jet+=size*(curl-dy);
     storm+=w*(.11*sin(d*13+curl*7+field[i]*13)-.11+.19*ramp((d-.24)*4))
    }
    const zone=jet*bands+seed%11;
    const thread=zone*4+sin(u*5+zone*.78)+field[i]*7;
    field[i]=field[i]*.75+storm+.158*sin(zone)+.103*cos(zone*2.13)
     +.064*sin(thread)+.049*cos(thread*2.23+field[i]*4)
   }
   layer(48,129,.058);layer(121,127,.05);layer(247,151,.029)
  }else if(style.small){
   layer(64,34,.116);layer(143,74,.083);layer(292,143,.059);layer(417,202,.035);
   // Irregular relief at two scales. Bake small rim and basin features
   // into the height field, then use the lighting vector for shading.
   const preserve=(1-.96*ramp(style.heat*2))*(.26+.74*rand(seed*53));
   const geology=Math.imul(seed,1000003);
   for(let i=0;i<260;i++){
    const cx=rand(geology+i)*width,cy=(.14+.72*rand(geology-i))*height;
    const radius=1.5+rand(geology+i+300)**4*8;
    const stretch=1/sin(cy*Math.PI/height);
    for(let y=max(0,floor(cy-radius*1.4));y<min(height,cy+radius*1.4);y++)
     for(let x=floor(cx-radius*1.4*stretch);x<cx+radius*1.4*stretch;x++){
      const j=y*width+(x+width)%width;
      const d=sqrt(((x-cx)/stretch)**2+(y-cy)**2)/radius+field[j]*.15;
      field[j]+=preserve*(.128*max(0,1-5*Math.abs(d-.95))-.19*ramp((.93-d)*4))
     }
   }
  }
  // Avoid a pinwheel where every meridian meets at a pole.
  for(let j=0;j<height*.065;j++){
   const blend=ramp(j/(height*.065));
   for(let i=j*width;i<(j+1)*width;i++){
    field[i]*=blend;field[field.length-1-i]*=blend;
    if(stellar&&!photosphere.waves){
     photosphere.a[i]*=blend;photosphere.b[i]*=blend;
     photosphere.a[field.length-1-i]*=blend;photosphere.b[field.length-1-i]*=blend
    }
   }
  }
  const map={field,width,height,bands,offset:seed%11,photosphere};
  if(!stellar&&typeof PlanetArt!=='undefined')PlanetArt.bake(map,body,style,seed);
  // Bound stellar textures separately to avoid retaining three large
  // floating-point maps for every host encountered while browsing.
  if(stellar){
   const keys=[...maps.keys()].filter(k=>k.startsWith('sun/'));
   if(keys.length>=8)maps.delete(keys[0])
  }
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
  // Avoid evicting the first stop with an unusually large tour.
  queue.length=min(queue.length,24);pending=queue;
  function next(){
   if(pending!==queue)return;
   const body=queue.shift();
   if(body)surface(body,!!body.star);
   if(queue.length)requestIdleCallback(next)
  }
  requestIdleCallback(next)
 }
 // ---- Spin axis (task 023) ----------------------------------------------------
 // The star's spin axis is the orbit normal of its reference planet (prograde,
 // assumed aligned) unless the archive has a measured sky-projected spin-orbit
 // angle λ for one of its plotted planets. λ is measured clockwise on the sky
 // from the projected orbit normal to the projected spin axis, as seen from
 // Earth (Fabrycky & Winn 2009, doi:10.1088/0004-637X/696/2/1230, eq. 1-2).
 // The axis is then the orbit normal turned by λ about the line of sight, so
 // its sky projection follows the measurement. The angle along the line of
 // sight is not measured; it is kept at the orbit's, never reported as ψ.
 // Nothing here touches photometry, radii, positions or orbital timing.
 const vdot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const vcross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const vunit=a=>{const l=Math.hypot(a[0],a[1],a[2]);return l>0?[a[0]/l,a[1]/l,a[2]/l]:null};
 // Rodrigues: v turned by th about the unit axis k (right-handed).
 function vrot(v,k,th){
  const c=cos(th),s=sin(th),d=vdot(k,v)*(1-c),x=vcross(k,v);
  return [v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]
 }
 // Perifocal axes (A toward periapsis, B 90° ahead) and the orbit normal
 // N = A×B of a plotted planet, read from the same ephemeris Space draws.
 // World frame: the observer sits at -Z (SpaceEphemeris.sky: front is z<0).
 function orbitBasis(p){
  if(typeof SpaceEphemeris==='undefined')return null;
  try{
   const A=vunit(SpaceEphemeris.ellipse(p,0));
   if(!A)return null;
   const w=SpaceEphemeris.ellipse(p,Math.PI/2),k=vdot(w,A);
   const B=vunit([w[0]-k*A[0],w[1]-k*A[1],w[2]-k*A[2]]);
   return B?{A,B,N:vcross(A,B)}:null
  }catch{return null}
 }
 const spins=new WeakMap();
 // {planet, lambda:{v,up,down,ref}|null, world:{pole}, plane:{pole}} for a host
 // star. pole is body +Y in the native frame of the view (the direction the
 // star's surface longitude advances against), i.e. minus the angular
 // momentum. Space: world frame. Systems: orbital plane x, y, normal.
 // Measured λ appears once the planets file is applied (HostParams.applied).
 // model: the caller's own system (Orbits.system); Systems and Space build it
 // without the Tours index, so Tours.system is only a fallback.
 function spinOf(star,model){
  model=model||(star?.name?system(star.name):null);
  if(!model?.plotted?.length)return null;
  const measured=typeof HostParams!=='undefined'&&HostParams.applied('planets')?1:0;
  const hit=spins.get(model);
  if(hit&&hit.measured===measured)return hit.value;
  let ref=model.plotted[0],lambda=null;
  if(measured)for(const p of model.plotted){
   const o=HostParams.obliquity(p.name);
   if(o&&Number.isFinite(o.lambda)){ref=p;lambda={v:o.lambda,up:o.up,down:o.down,ref:o.ref};break}
  }
  const b=orbitBasis(ref);
  const istar=typeof StellarClass!=='undefined'&&StellarClass.inclination?StellarClass.inclination(star?.name||model.star?.name)||null:null;
  let value={planet:ref.name,lambda,istar,world:null,plane:null};
  if(b){
   const d=[0,0,-1],nd=vdot(b.N,d);
   // F&W: λ is clockwise on the sky when the orbit's angular momentum points
   // toward the observer (a counterclockwise orbit). (i, λ) and (180° − i, −λ)
   // are the same observation. The ephemeris draws the i < 90° orbit
   // clockwise (nd > 0 here), which is that partner: λ turns counterclockwise.
   // Arithmetic rotation about d = (0, 0, −1) is clockwise on the screen.
   const th=lambda?-(nd<0?-1:1)*lambda.v*Math.PI/180:0;
   let world=vrot(b.N,d,th);
   // The same line of sight in the Systems plane: perifocal components of d,
   // turned by that planet's plane angle (Orbits.ellipse).
   const a=ref.angle||0,u=vdot(b.A,d),w=vdot(b.B,d);
   const dp=vunit([u*cos(a)-w*sin(a),u*sin(a)+w*cos(a),nd]);
   let plane=vrot([0,0,1],dp,th);
   // Measured i★ (task 029): keep the direction on the sky (orbit normal
   // turned by λ, or the orbit normal alone where λ is unmeasured) and set
   // the tilt toward or away from us to the paper's i★. The paper's i★
   // goes with its i < 90° orbit; when the drawn orbit is the 180° − i
   // partner (nd < 0), so is the star: i★ → 180° − i★.
   const tilt=istar?istar.v*Math.PI/180:null;
   if(tilt!=null){
    const s=nd<0?-1:1,set=(v,los)=>{
     const k=vdot(v,los),sky=vunit([v[0]-k*los[0],v[1]-k*los[1],v[2]-k*los[2]]);
     return sky?[0,1,2].map(i=>s*cos(tilt)*los[i]+sin(tilt)*sky[i]):v
    };
    world=set(world,d);plane=set(plane,dp)
   }
   value={planet:ref.name,lambda,istar,world:{pole:world.map(x=>-x)},plane:{pole:plane.map(x=>-x)}}
  }
  spins.set(model,{measured,value});
  return value
 }
 // Caption for the star card in Systems and the Space HUD. One source of
 // text so both views say the same thing.
 function spinNote(star,model){
  const s=spinOf(star,model),l=s?.lambda;
  const turn=rotationNote(star);
  const fmt=x=>typeof HostParams!=='undefined'?HostParams.fmt(x):String(x.v);
  const i=s?.istar,iText=i?'i★ = '+fmt({v:i.v,up:i.up,down:i.down})+'° measured ('+i.cite+').':'';
  const iRef=i?{label:i.cite,url:'https://doi.org/'+i.doi}:null;
  if(!l&&!i)return {text:'Spin axis assumed aligned with the orbits.',detail:turn,lambda:null,istar:null,ref:null,rotation:turn};
  if(!l)return {text:iText,detail:'The pole’s tilt toward us is the measured i★ ('+i.method+(i.paper?'; '+i.paper:'')+'); its direction on the sky is assumed from the orbit. '+turn,lambda:null,istar:i,ref:iRef,planet:s.planet,rotation:turn};
  return {text:'λ = '+fmt({v:l.v,up:l.up,down:l.down})+'° measured ('+l.ref.label+').'+(i?' '+iText:''),
   detail:(i?'Full 3D pole: λ on the sky and the measured i★ toward us ('+i.method+(i.paper?'; '+i.paper:'')+'). ':'Only the sky-projected angle is measured; the tilt toward or away from us is assumed. ')+turn,
   lambda:l,istar:i||null,ref:l.ref,istarRef:iRef,planet:s.planet,rotation:turn}
 }
 // How fast the drawn surface turns, and why (task 026).
 function rotationNote(star){
  const r=star?rotationOf(star):null;
  if(!r)return 'Rotation rate illustrative (class default).';
  return 'Surface turns at the measured rotation period, '+(+r.prot.toPrecision(3))+' d, time-lapse 1 s ≈ 4.5 h'+(r.capped?' (capped at '+SPIN_MAX+' turns per second)':'')+'.'
 }
 // A stellar disk uses right, down, near coordinates. The camera moves
 // around a fixed star. Its illustrative spin axis belongs to the object,
 // independent of the view and of the time-lapse activity clock.
 // pole (optional, from spinOf) is body +Y in the view's native frame.
 function starFrame(view,tilt,pole){
  let m;
  const arc=(from,to)=>{
   // Shortest turn of the body basis that takes `from` onto `to`.
   const k=vcross(from,to),s=Math.hypot(...k),c=vdot(from,to);
   if(s<1e-12)return c>0?v=>v:v=>{const o=Math.abs(from[0])<.9?[1,0,0]:[0,1,0],q=vunit(vcross(from,o));return vrot(v,q,Math.PI)};
   const q=vunit(k),th=Math.atan2(s,c);
   return v=>vrot(v,q,th)
  };
  if(view?.eye){
   const {r,u,f,eye}=view,d=Math.hypot(...eye);
   if(!(d>0))return starFrame(null,tilt);
   // Rotate the camera basis onto the actual line of sight. Merely
   // steering a stationary free camera must not expose a new hemisphere.
   const n=eye.map(v=>v/d);
   const dot=a=>a[0]*n[0]+a[1]*n[1]+a[2]*n[2];
   const denom=1-dot(f);
   if(denom<1e-8)return starFrame(null,tilt);
   const tangent=a=>{
    const k=dot(a)/denom;
    return a.map((v,i)=>v-k*(n[i]-f[i]))
   };
   const x=tangent(r),y=tangent(u);
   // Without a pole, body +Y, the spin axis, is world +Y: the orbit normal
   // of an edge-on ephemeris orbit. Surface longitude decreases with time,
   // so this turns the star in the same sense as its planets. With a pole
   // the whole body basis turns by the shortest arc from +Y onto it.
   let B=[[-1,0,0],[0,1,0],[0,0,-1]];
   if(pole){const t=arc([0,1,0],pole);B=B.map(t)}
   m=[0,0,0,0,0,0,0,0,0];
   B.forEach((b,j)=>{m[j]=vdot(b,x);m[3+j]=-vdot(b,y);m[6+j]=vdot(b,n)})
  }else if(view){
   // Same projection as the orbital plane in Systems and guided tours,
   // with the spin axis along the orbit normal (body +Y to orbital -Z).
   const a=view.rotation||0,b=view.tilt||0;
   const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
   if(pole){
    const P=[[ca,sa*cb,sa*sb],[-sa,ca*cb,ca*sb],[0,-sb,cb]];
    let B=[[1,0,0],[0,0,-1],[0,1,0]];
    const t=arc([0,0,-1],pole);B=B.map(t);
    m=[0,0,0,0,0,0,0,0,0];
    B.forEach((q,j)=>{for(let i=0;i<3;i++)m[3*i+j]=q[0]*P[0][i]+q[1]*P[1][i]+q[2]*P[2][i]})
   }else m=[ca,0,-sa, sa*cb,sb,ca*cb, sa*sb,-cb,ca*sb]
  }else m=[-1,0,0, 0,-1,0, 0,0,1]
  const a=cos(tilt),b=sin(tilt);
  for(let i=0;i<9;i+=3){
   const x=m[i],y=m[i+1];m[i]=x*a+y*b;m[i+1]=y*a-x*b
  }
  return m
 }
 function projectStar(m,x,y,z){
  return [m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]
 }
 // Invert the orthonormal frame at each visible normal. Cache the UVs
 // between camera moves, even while the simulated star keeps spinning.
 function starUV(mesh,m){
  const {normal,image}=mesh;
  if(mesh.axes?.every((a,i)=>a===m[i]))return false;
  mesh.axes=m;
  for(let i=3,k=0;i<image.data.length;i+=4,k+=5){
   if(!image.data[i])continue;
   const x=normal[k],y=normal[k+1],z=normal[k+2];
   const a=m[0]*x+m[3]*y+m[6]*z,b=m[1]*x+m[4]*y+m[7]*z,d=m[2]*x+m[5]*y+m[8]*z;
   normal[k+3]=Math.atan2(a,d)/tau+.5;
   normal[k+4]=Math.asin(min(1,max(-1,b)))/Math.PI+.5
  }
  return true
 }
 // Planet body frame (task 032), the starFrame convention: column j is body
 // axis j in view coordinates (x right, y down, z to the viewer). The spin
 // is about body -Y, so the frame from starFrame(view,0) puts the planet's
 // spin axis on the orbit normal (zero obliquity assumed, as for the star)
 // and turns it with the camera. No frame: the screen-up pole of an
 // edge-on view, exactly as before.
 const IDENTITY=[1,0,0,0,1,0,0,0,1];
 // Within 1e-12 of identity (e.g. cos(pi/2) at an edge-on camera) is the
 // screen pole exactly, so an edge-on view draws today's image byte for byte.
 const tiltedFrame=m=>!!m&&m.some((v,i)=>Math.abs(v-IDENTITY[i])>1e-12);
 function planetUV(mesh,m){
  if(tiltedFrame(m))return starUV(mesh,m);
  if(!tiltedFrame(mesh.axes))return false;
  const {normal,uv0}=mesh;mesh.axes=IDENTITY;
  for(let i=0,k=0;i<uv0.length;i+=2,k+=5){normal[k+3]=uv0[i];normal[k+4]=uv0[i+1]}
  return true
 }
 function planetFrame(view){return view?starFrame(view,0):null}
 function disk(p,r,t,stellar,phase=0,light=0,kelvin,host,distance,frame,context){
  // Opt-in GPU photosphere (star-gl.js). It returns null on any failure,
  // and this CPU path stays the default and the fallback.
  if(stellar&&typeof StarGL!=='undefined'&&StarGL.active()){
   const map=surface(p,true);
   const tile=StarGL.disk({key:p.name+'/'+(p.temp||0),map,t,temp:StellarClass.of(p).temp||p.temp,radius:r,context,frame:frame||starFrame(null,map.photosphere.tilt),body:p,still:reducedMotion});
   if(tile)return tile
  }
  // Opt-in GPU planet surface (planet-gl.js) on the same context.
  if(!stellar&&typeof PlanetGL!=='undefined'&&PlanetGL.active()){
   const style=look(p,kelvin),tile=PlanetGL.disk({key:p.name+'/'+style.group,body:p,map:surface(p,false),style,t,phase,light,host,distance,radius:r,context,frame:tiltedFrame(frame)?frame:undefined});
   if(tile)return tile
  }
  const n=stellar?(r<58?96:384):r>55?256:r>29?144:r>12?72:32;
  const mesh=sphere(n),{image,normal,c,tile}=mesh,out=image.data;
  if(stellar&&!frame)frame=starFrame(null,surface(p,true).photosphere.tilt);
  const changed=stellar?starUV(mesh,frame):planetUV(mesh,frame);
  if(!changed&&mesh.last===p&&mesh.time===t&&mesh.phase===phase&&mesh.light===light&&mesh.kelvin===kelvin&&mesh.host===host&&mesh.distance===distance)return tile;
  mesh.host=host;mesh.distance=distance;
  mesh.last=p;mesh.time=t;mesh.phase=phase;mesh.light=light;mesh.kelvin=kelvin;
  const map=surface(p,stellar),{field,width,height,bands,offset}=map;
  const style=stellar?null:look(p,kelvin),gas=style?.gas;
  const P=!stellar&&tiltedFrame(frame)?[frame[1],frame[4],frame[7]]:null;
  if(map.art)return PlanetArt.paint(mesh,map,style,t,phase,light,host,distance,P);
  // Artistic differential rotation. Bounded shear keeps adjacent cloud
  // belts coherent even after long simulations or a reverse seek.
  const {flow,invCos}=mesh;
  const spin=(stellar?map.photosphere.spin:gas?.39:.23)*t,az=sqrt(max(0,1-phase*phase));
  for(let row=0;row<n;row++){
   const k=row*n*5+floor(n/2)*5,lat=normal[k+4],y=normal[k+1];
   const shear=gas?.006*sin(lat*bands+offset)*sin(t*3.6+lat*4):0;
   flow[row]=((spin+shear)%1+1)%1
  }
  const lx=-az*cos(light),ly=-az*sin(light);
  const T=clamp(((stellar&&StellarClass.of(p).temp)||p.temp||5600)/100,18,300);
  const [red,green,blue]=stellar?
   [T<=66?255:329.7*(T-60)**(-.133),T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755),T>=66?255:138.52*Math.log(T-10)-305]:
   style.tint;
  const hot=style?.hot,heat=style?.heat||0,white=style?.white;
  const rimPower=gas?(94+style.fluff*68)*(1+.7*max(0,-phase)):0;
  const reflection=gas?1-.52*heat:1-.24*heat;
  const convection=stellar?1-.57*ramp((T-57)/30):1;
  // Approximate broadband, quadratic limb darkening for the illustration.
  // The chart uses its own photometric model and never samples this texture.
  const darken=stellar?.48-.19*ramp((T-45)/55):0;
  const warmth=1-ramp((T-38)/40);
  const waves=map.photosphere?.waves,rate=waves?1.27:2.45;
  const ca=cos(t*rate),cb=sin(t*rate);
  const cc=cos(t*2.08)/1800,cd=sin(t*2.08)/1800;
  const C=map.photosphere?.c,D=map.photosphere?.d;
  const A=map.photosphere?.a,B=map.photosphere?.b;
  for(let row=0,i=0,k=0;row<n;row++){
   let turn=flow[row],sec=invCos[row];const end=(row+1)*n*4;
   for(;i<end;i+=4,k+=5){
    if(!out[i+3])continue;
    const x=normal[k],y=normal[k+1],z=normal[k+2];
    // A tilted planet frame: latitude varies along a screen row.
    let py=y;
    if(P){
     py=P[0]*x+P[1]*y+P[2]*z;sec=1/sqrt(max(1e-6,1-py*py));
     const lat=normal[k+4],shear=gas?.006*sin(lat*bands+offset)*sin(t*3.6+lat*4):0;
     turn=((spin+shear)%1+1)%1
    }
    const u=(normal[k+3]+turn)*width,ix=floor(u),v=normal[k+4]*(height-1);
    const iy=min(height-2,floor(v)),j=iy*width+ix%width,q=(ix+1)%width+iy*width;
    const a=field[j],b=field[q],d=field[j+width],e=field[q+width];
    const g=a+(b-a)*(u-ix),grain=g+(d+(e-d)*(u-ix)-g)*(v-iy);
    if(stellar){
     const fx=u-ix,fy=v-iy;
     const aa=A[j]+(A[q]-A[j])*fx,ab=A[j+width]+(A[q+width]-A[j+width])*fx;
     const ba=B[j]+(B[q]-B[j])*fx,bb=B[j+width]+(B[q+width]-B[j+width])*fx;
     const cycle=(aa+(ab-aa)*fy)*ca+(ba+(bb-ba)*fy)*cb;
     if(waves){
      const c0=C[j]+(C[q]-C[j])*fx,c1=C[j+width]+(C[q+width]-C[j+width])*fx;
      const d0=D[j]+(D[q]-D[j])*fx,d1=D[j+width]+(D[q+width]-D[j+width])*fx;
      const ripple=cycle+(c0+(c1-c0)*fy)*cc+(d0+(d1-d0)*fy)*cd;
      // The rotated latitude drives pole brightening. Limb darkening
      // stays in the observer frame, independent of the spin axis.
      const pole=frame[1]*x+frame[4]*y+frame[7]*z;
      const gravity=map.photosphere.rapid?.32*(pole*pole-.33):0;
      const limb=1-z,contrast=gravity+ripple+.58*grain;
      const l=(1-(darken+.16*limb)*limb)*(1+contrast);
      const light=l-.45*max(0,l-1),white=max(0,contrast)*118;
      out[i]=red*light+white;
      out[i+1]=green*light+.78*white;
      out[i+2]=blue*(.47+.53*light-.07*limb)+.53*white;
      continue
     }
     const limb=1-z,activity=(grain+cycle)*convection;
     const l=(1-(darken+.23*limb)*limb)*max(.06,1+activity);
     // Bright faculae gain contrast towards the limb. A soft shoulder
     // retains granular structure in the brightest parts of the disk.
     const intensity=l-.68*max(0,l-.78),facula=max(0,activity-.13)*(60+185*limb);
     const cool=max(0,-activity-.08);
     out[i]=red*intensity+facula;
     out[i+1]=green*intensity*(1-.085*limb-.21*cool-(.10+.1*limb)*warmth)+facula;
     out[i+2]=max(13,blue)*intensity*max(0,1-.23*limb-.39*cool-(.18+.18*limb)*warmth)+facula
    }else{
     const incidence=x*lx+y*ly+z*phase,lit=max(0,incidence);
     const limb=1-z;
     if(gas){
      // A narrow tangent path and wider haze. Illuminate only the rim
      // facing the star, with stronger forward scattering at crescent.
      const path=limb*limb,air=path*(.28+.72*path);
      const rim=rimPower*air*ramp((incidence+.22)*3.85);
      const cloud=ramp((grain+.14)*3.15);
      const amount=.014+reflection*sqrt(lit)*max(.12,.82+grain*1.21)*(1-.3*air);
      const glow=heat*(.11+white*.14+.75*ramp((incidence+.24)*.92))*(.84+grain*.62)*(.72+.28*z);
      const blueSky=cloud*amount;
      out[i]=red*amount+blueSky*27+(.48+.52*hot)*rim+201*glow;
      out[i+1]=green*amount+blueSky*45+(.78-.12*hot)*rim+(75+112*white)*glow;
      out[i+2]=blue*amount+blueSky*74+(1-.62*hot)*rim+(17+111*white)*glow
     }else{
      // Transform the light into the local east and south basis before
      // applying the terrain gradient. The relief follows a rotating sphere.
      // East is pole x normal, south the pole's tangent part (P = screen down
      // reduces to the original expressions).
      const east=(P?lx*(P[1]*z-P[2]*y)+ly*(P[2]*x-P[0]*z)+phase*(P[0]*y-P[1]*x):z*lx-x*phase)*sec;
      const south=((P?P[0]*lx+P[1]*ly+P[2]*phase:ly)-py*incidence)*sec;
      const du=((b-a)*(1-v+iy)+(e-d)*(v-iy))*min(2,sec);
      const dv=(d-a)*(1-u+ix)+(e-b)*(u-ix);
      const slope=1.9*(east*du+south*dv);
      const relief=(.08*lit+.92*max(0,lit-slope))*ramp(lit*10);
      const amount=.012+reflection*sqrt(relief)*max(.18,.87+grain*1.22)*(1-.43*heat);
      // Hot basins and fissures are hypothetical, not mapped geology.
      const day=ramp((incidence+.15)*1.15),pool=heat*.19-.214-grain+day*.091;
      const melt=ramp(pool*7.5),fissure=ramp((.037-Math.abs(pool+.062))*28);
      const glow=heat*(.18+.87*day)*(.17+1.28*melt+.72*fissure)*(.55+.45*z);
      out[i]=red*amount+324*glow+heat*lit*39;
      out[i+1]=green*amount+glow*(43+90*glow+29*white);
      out[i+2]=blue*amount+glow*(4+27*glow+42*white)
     }
    }
   }
  }
  c.putImageData(image,0,0);
  return tile
 }
 // view (optional): the camera of the orbit drawing, as for sun(): a plane
 // {rotation,tilt} (Systems, tours) or an eye {eye,f,r,u} (Space). The
 // planet's spin axis then follows the camera like the star's.
 function world(c,p,x,y,r,t=0,phase=0,light=0,kelvin,host,distance,view){
  if(!(r>0))return;
  const style=look(p,kelvin);
  c.save();c.translate(x,y);
  if(r>7&&(style.gas||style.heat>.03)){
   c.save();c.rotate(light);c.globalCompositeOperation='lighter';
   // Scale and tint the illustrative scattering rim. Offset it toward
   // the star and weaken it when we mainly see the planet's dark side.
   const shift=-r*.064*sqrt(max(0,1-phase*phase));
   const extent=1+(style.gas?.022+.065*style.fluff:.012)+.075*style.heat;
   const haze=c.createRadialGradient(shift,0,r*.90,shift,0,r*extent);
   const rgb=style.heat>.65?'255,144,72':style.hot>.20?'255,192,133':'122,198,255';
   const opacity=style.gas?.5+.18*max(0,-phase):(.13+.24*style.heat)*(.77+.23*phase);
   haze.addColorStop(0,'rgba('+rgb+','+opacity+')');haze.addColorStop(.45,'rgba('+rgb+','+opacity*.45+')');haze.addColorStop(1,'rgba('+rgb+',0)');
   c.fillStyle=haze;c.fillRect(-r*1.24,-r*1.24,r*2.48,r*2.48);c.restore()
  }
  // A GPU tidal shape is drawn about the catalog radius (extent > 1).
  const tile=disk(p,r,t,false,phase,light,kelvin,host,distance,planetFrame(view)||undefined,c),e=tile.planetExtent||1;
  c.drawImage(tile,-r*e,-r*e,2*r*e,2*r*e);c.restore()
 }
 // Project an arcade of expanding magnetic arches from each bipolar region.
 // The same spin drives both the emitting strands and their surface anchors.
 // Each strand passes through the near or far hemisphere, so we draw the far
 // segments before the opaque photosphere and the near segments after it.
 function arcades(c,star,r,t,side,frame){
  const {spin,regions,strength,active}=star;
  if(r<16||strength<.04)return;
  const quality=r<44?0:r<100?1:2;
  const steps=12+quality*8;
  const wave=new Float32Array((steps+1)*3);
  for(const [i,g] of regions.entries()){
   const lon=g.lon-spin*t*tau,sl=sin(lon),cl=cos(lon),sa=sin(g.lat),ca=cos(g.lat);
   const u=cos(g.angle),v=sin(g.angle);
   const [x,y,z]=projectStar(frame,sl*ca,sa,cl*ca);
   // Rotate the local east and south vectors into the footpoint baseline.
   const [bx,by,bz]=projectStar(frame,u*cl-v*sl*sa,v*ca,-u*sl-v*sa*cl);
   const [nx,ny,nz]=projectStar(frame,-v*cl-u*sl*sa,u*ca,v*sl-u*sa*cl);
   const far=z*side;
   if(far<-(g.spread+.12)||z<-.8)continue;
   const edge=ramp((.62-Math.abs(z))*2);
   if(!edge&&(quality<2||z<0))continue;
   const intensity=strength*(.17+.83*edge);
   const sec=t+(i===2?0:g.age*17),period=(active?12:26)+g.age*9;
   // A fast rise and a slower cooling tail at the flare kernel.
   const age=((sec+period-1.1)%period+period)%period;
   const flare=ramp(age/.34)*Math.exp(-max(0,age-.34)*1.38)*strength;
   const threads=2+floor(edge*(2+4*quality));
   const size=max(.45,r*.0034);
   const height=g.high*(.94+.10*sin(t*1.36+g.phase)+.31*flare);
   // Broad, softly emitting bases sit just above the line joining the spots.
   if(z*side>0&&(edge||flare>.005)){
    const f=cos(g.spread),p=sin(g.spread);
    for(const k of [-1,1]){
     const X=(x*f+k*bx*p)*r,Y=(y*f+k*by*p)*r;
     const burn=intensity*(.85+.15*cos(g.phase+k*t*4));
     const pulse=flare*(k===1?1:.5);
     halo(c,X,Y,(g.radius*2+.045+.075*pulse)*r,'255,83,24',[[0,.66*burn+.29*pulse],[.38,.28*burn+.22*pulse],[1,0]]);
     if(quality>0)halo(c,X,Y,(g.radius+.018)*r,'255,207,123',[[0,.58*burn],[.47,.19*burn],[1,0]]);
     if(pulse>.005){
      halo(c,X,Y,r*(.185+.085*pulse),'255,204,140',[[0,.95*pulse],[.19,.51*pulse],[.4,.14*pulse],[1,0]]);
      halo(c,X,Y,r*.074,'255,245,241',[[0,pulse],[.22,.93*pulse],[1,0]])
     }
    }
   }
   for(let j=0;j<threads;j++){
    const f=j/threads,phase=g.phase+j*2.39;
    const rise=height*(.57+.55*f+.11*cos(phase)+.045*sin(t*2+phase));
    const spread=g.spread*(.71+.31*f+.13*cos(phase*3.4));
    const twist=(.24*sin(phase+.78*t)+.33*g.skew)*g.spread;
    const pulse=((sec*(.4+.16*sin(phase))+j*.132)%1+1)%1;
    const front=(j%3===0?1-pulse:pulse)*steps;

    // The magnetic arc rises out of the sphere and twists slightly in
    // its local tangent plane. Trace brighter knots along the field lines.
    for(let k=0;k<=steps;k++){
     const a=k*Math.PI/steps,h=sin(a),q=cos(a);
     const w=h*(.012*sin(9*a+phase+t*1.3)+.023*cos(5*a+phase-t*.84));
     const b=(-q+h*g.skew*.42+w)*spread;
     const d=h*twist+g.radius*(w*2+.14*sin(phase)+h*.24*sin(3*a+phase+t));
     const l=sqrt(max(0,1-b*b-d*d))+h*rise*(1+q*g.skew+w);
     const depth=z*l+bz*b+nz*d;
     wave[k*3]=(x*l+bx*b+nx*d)*r;wave[k*3+1]=(y*l+by*b+ny*d)*r;wave[k*3+2]=side*depth
    }
    // Split at every depth crossing. A twisted strand can cross the rim
    // multiple times. Never connect occluded portions with a chord.
    function path(lo,hi){
     let visible=false;
     c.beginPath();
     for(let k=lo*3;k<hi*3;k+=3){
      const d=wave[k+2],e=wave[k+5];
      if(d<0&&e<0)continue;
      const x=wave[k],y=wave[k+1],u=wave[k+3],v=wave[k+4];
      if(!visible||d<0){
       const a=d<0?d/(d-e):0;
       c.moveTo(x+(u-x)*a,y+(v-y)*a)
      }
      const b=e<0?d/(d-e):1;
      c.lineTo(x+(u-x)*b,y+(v-y)*b);visible=true
     }
     return visible
    }
    function line(width,alpha,color){
     c.lineWidth=width*size;c.strokeStyle='rgba('+color+','+alpha+')';c.stroke()
    }
    if(!path(0,steps))continue;
    const bright=intensity*(.69+.19*sin(phase+t*1.76)+.31*flare);
    if(j%3===0&&edge){
     line(13,.061*bright,'255,54,12');
     line(4,.093*bright,'255,88,22')
    }
    line(.93+.51*sin(phase),.43*bright,'255,114,35');
    if(path(max(0,floor(front-steps*.134)),min(steps,floor(front+steps*.13)))){
     line(2.5,.22*bright,'255,86,22');
     line(1.05,.62*bright,'255,189,78')
    }
   }
  }
 }
 function atmosphere(c,star,r,t,color,frame){
  const strength=star.strength;
  halo(c,0,0,r*4.2,color,[[0,.49],[.24,.21],[.34,.067],[.57,.018],[1,0]]);
  halo(c,0,0,r*1.6,color,[[0,.78],[.6,.50],[.64,.27],[.72,.066],[1,0]]);
  if(star.waves&&r>=7){
   // Bloom at the bright limb, stronger near a rapid rotator's poles.
   halo(c,0,0,r*1.34,'73,142,255',[[0,.12],[.746,.39],[.78,.14],[.86,.035],[1,0]]);
   if(star.rapid)for(const sign of [-1,1]){
    const x=sign*frame[1],y=sign*frame[4],edge=x*x+y*y;
    halo(c,x*r*.88,y*r*.88,r*.77,'154,208,255',[[0,.47*edge],[.44,.14*edge],[1,0]])
   }
  }
  if(r<7||strength<.04)return;
  // A stylized, exposure-enhanced inner corona. Draw faint radial
  // threads above active regions as they approach the stellar limb.
  // Their motion follows the same spin and tilt as the bright arcades.
  if(r>=44)for(const g of star.regions){
   const lon=g.lon-star.spin*t*tau;
   const [px,py,depth]=projectStar(frame,sin(lon)*cos(g.lat),sin(g.lat),cos(lon)*cos(g.lat));
   if(Math.abs(depth)>.56)continue;
   const base=Math.atan2(py,px);
   const edge=ramp(1-Math.abs(depth)/.56),bend=.17*g.skew+.025*sin(.7*t+g.phase);
   const height=.15+.35*ramp(g.high*4.2);
   for(let layer=0;layer<3;layer++){
    c.beginPath();
    for(let j=0;j<14;j++){
     const i=j+layer*14,off=.17*sin(3.73*i+g.phase);
     const length=height*(.64+.32*cos(i*5.3+g.phase)+.04*sin(t+i));
     for(let k=0;k<=5;k++){
      const u=k*.2,angle=base+off*(1-.68*u)+bend*u*u;
      const rad=r*(.98+length*u);
      const x=rad*cos(angle),y=rad*sin(angle);
      if(k)c.lineTo(x,y);else c.moveTo(x,y)
     }
    }
    c.lineWidth=max(.5,r*(.004+.012*layer));
    c.strokeStyle='rgba('+color+','+(.089*strength*edge/(1+2*layer))+')';c.stroke()
   }
  }
  // Enhanced red chromospheric fringe and rapidly changing limb jets.
  halo(c,0,0,r*1.19,'255,30,20',[[0,.45],[.835,.56*strength],[.858,.29*strength],[.91,.064*strength],[1,0]]);
  // Each jet is rooted at a fixed point on the star, turns with the
  // surface about the spin axis and shows only near the visible limb, so
  // camera moves and the activity clock both carry the fringe with the star.
  const count=min(400,floor(r*2.3)),turn=star.spin*t*tau,m=frame;
  for(let j=0;j<3;j++){
   c.beginPath();
   for(let i=0;i<3*count;i++){
    const id=3*i+j,h=1-2*(id+.5)/(9*count),q=sqrt(1-h*h);
    const lon=id*2.39996-turn,X=sin(lon)*q,Z=cos(lon)*q;
    const depth=m[6]*X+m[7]*h+m[8]*Z,edge=ramp(1-Math.abs(depth)/.36);
    if(!edge)continue;
    const px=m[0]*X+m[1]*h+m[2]*Z,py=m[3]*X+m[4]*h+m[5]*Z,a=Math.atan2(py,px);
    const x=cos(a)*r,y=sin(a)*r;
    const d=sin(id*47.3),k=1+edge*(.018+.012*sin(id*3.7+4*t)+.032*d**6);
    const tilt=.017*sin(4*a+1.1*t)+.008*cos(i*1.78);
    c.moveTo(.989*x,.989*y);c.lineTo(k*x-y*tilt*edge,k*y+x*tilt*edge)
   }
   c.lineWidth=max(.48,r*(.002+.0025*j));
   c.strokeStyle='rgba(255,91,26,'+strength*(.27-.077*j)+')';c.stroke()
  }
 }
 const tints={blue:'150,201,255',yellow:'255,182,85',red:'255,75,34',neutral:'255,222,181'};
 // No Teff: a neutral grey disk, never a Sun. Pulsars: a point marker,
 // because a neutron star is about 10 km across and never to scale here.
 function placeholder(c,kind,x,y,r){
  c.save();c.translate(x,y);
  const pulsar=kind.regime==='pulsar',size=pulsar?max(1.5,min(4,r*.08)):r;
  if(pulsar){
   c.strokeStyle='rgba(205,232,255,.85)';c.lineWidth=1;c.beginPath();
   const arm=max(6,min(r,48)*.6);
   c.moveTo(-arm,0);c.lineTo(-size*2.2,0);c.moveTo(size*2.2,0);c.lineTo(arm,0);
   c.moveTo(0,-arm);c.lineTo(0,-size*2.2);c.moveTo(0,size*2.2);c.lineTo(0,arm);c.stroke();
   c.beginPath();c.arc(0,0,size*3.2,0,tau);c.stroke()
  }else{
   const g=c.createRadialGradient(-.3*r,-.3*r,0,0,0,r);
   g.addColorStop(0,'#a7adb5');g.addColorStop(1,'#5b6169');
   c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
  }
  if(pulsar){c.fillStyle='#f4fbff';c.beginPath();c.arc(0,0,size,0,tau);c.fill()}
  if(r>=7&&!pulsar){c.setLineDash?.([max(2,r*.05),max(2,r*.04)]);c.strokeStyle='rgba(214,220,228,.8)';c.lineWidth=max(.65,r*.01);c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.setLineDash?.([])}
  if(r>=24){
   c.font='500 '+Math.round(clamp(r*.14,10,14))+'px Inter, system-ui';c.textAlign='center';c.fillStyle='#dbe4ee';
   c.fillText(pulsar?'Neutron star · not to scale':'Temperature unknown',0,pulsar?max(10,min(r,48)*.6)+14:r+16)
  }
  c.restore()
 }
 function sun(c,p,x,y,r,t=0,view){
  if(!(r>0))return;
  const kind=StellarClass.of(p);
  if(kind.regime==='unknown'||kind.regime==='pulsar'){placeholder(c,kind,x,y,r);return}
  const color=tints[kind.colourBand];
  const star=surface(p,true).photosphere;
  // Space draws pass an eye, Systems and tours a plane rotation. Both put
  // the axis on the orbit normal (or the measured λ tilt) via spinOf.
  let spin=view&&(view.eye||view.rotation!==undefined)?spinOf(p,view.model):null;
  // One λ source (task 026): the GPU star (star-gl.js) draws on this same frame.
  const frame=starFrame(view,star.tilt,view?.eye?spin?.world?.pole:spin?.plane?.pole);
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.shadowBlur=0;
  c.lineCap='round';c.lineJoin='round';
  atmosphere(c,star,r,t,color,frame);
  arcades(c,star,r,t,-1,frame);
  const field=typeof Activity!=='undefined'&&Activity.overlay;   // task 033: "Magnetic field (model)", off by default
  if(field)Activity.drawField(c,p,star,r,t,frame,-1,projectStar);
  c.globalCompositeOperation='source-over';
  // A GPU Roche-shaped star spans ±R_eq (tile.starExtent catalog radii).
  const tile=disk(p,r,t,true,0,0,undefined,undefined,undefined,frame,c),e=tile.starExtent||1;
  c.drawImage(tile,-r*e,-r*e,r*2*e,r*2*e);
  c.globalCompositeOperation='lighter';
  arcades(c,star,r,t,1,frame);
  if(field)Activity.drawField(c,p,star,r,t,frame,1,projectStar);
  if(r>=7&&e===1){
   c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle='rgba('+color+',.74)';c.lineWidth=max(.65,r*.006);c.stroke()
  }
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
 // Films use one evidence vocabulary (task 054): measured, derived, hypothesis, illustration.
 const filmWords=s=>s.replace(/\((observed|inferred|illustrative)\b/g,(all,k)=>'('+({observed:'measured',inferred:'derived',illustrative:'illustration'})[k]).replace(/false[- ]colou?r/gi,'illustration colour');
 function render(c,w,h,f,t,titles){
  const n=f.route.length,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,name=f.route[i],model=system(name);
  if(!model)return;
  const a=f.transition&&f.transition!=='travel'?1:fade(u/.275)*fade((1-u)/.24),fx=f.fx,short=Math.min(w,h),m=model.plotted;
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
  const push=focus&&fx.Closeup!==false?fade((u-.24)/.34)*fade((.945-u)/.215):0;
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
      // Resolve the fast bend near periastron without changing trail time.
      const fraction=k/46;
      const now=project(position(p,days-tail*(p.ecc>.65?fraction*fraction:fraction)),p,j);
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
    const phase=-z/max(.1,Math.hypot((px-x)/d,(py-y)/d,z));
    if(hero&&gas){
     const prev=project(position(p,days-.0003*(p.period||0)),p,m.indexOf(p));
     PlanetPhysics.trace(c,p,px,py,r,light,Math.atan2(prev[1]-py,prev[0]-px),u,local.ratio,phase)
    }
    world(c,p,px,py,r,u,phase,light,local.temp,model.star,p.a/sqrt(local.ratio),{rotation:angle,tilt:Math.acos(-tilt)});
    if(fx.Text&&py-r>83&&py<h-175&&px>68&&px<w-68&&!used.some(([a,b])=>Math.abs(px-a)<138&&Math.abs(py-r-b)<31)){
     c.globalAlpha*=hero?1:ramp((opacity-.42)/.38);
     used.push([px,py-r]);
     c.font='600 '+(hero?20:16)+'px Inter';c.textAlign='center';c.fillStyle=hero?'#aeffed':'#d9e9ff';c.fillText(p.name,px,py-r-13)
    }
   };
   planetsOnScreen.sort((a,b)=>a.pt[2]-b.pt[2]);
   // Imaged dust disk (disk.js, task 030) on the same compressed lanes.
   const dust=fx.Disks!==false&&typeof Disk!=='undefined'&&Disk.flyby(c,name,{x,y,factor,angle,tilt,inclination,perspective,pairs:m.map((p,j)=>[p.a,lane(j)]),temp:model.star.temp,alpha:c.globalAlpha,days});
   if(dust)dust(false);
   planetsOnScreen.filter(o=>o.pt[2]<0).forEach(drawOrb);
   c.globalAlpha=a;const view={rotation:angle,tilt:Math.acos(-tilt)},clock=u*(f.duration||15)/n;
   // Two suns where a companion is measured (binary.js); else the host alone.
   if(!(typeof Binary!=='undefined'&&Binary.drawFilm(c,model,days,x,y,rStar,clock,view,v=>project(v,m[0]||{a:1},0),fx.Text,w,h)))sun(c,model.star,x,y,rStar,clock,view);
   if(dust)dust(true);
   planetsOnScreen.filter(o=>o.pt[2]>=0).forEach(drawOrb)
  }
  c.globalAlpha=(i===0?1:fade(u/.135))*(i===n-1?1:fade((1-u)/.135));c.textAlign='left';
  if(titles){
   const g=c.createLinearGradient(0,h-230,0,h);g.addColorStop(0,'#02061200');g.addColorStop(.53,'#010512a6');g.addColorStop(1,'#010512ed');c.fillStyle=g;c.fillRect(0,h-230,w,230);
   c.font='700 17px Inter';c.fillStyle='#91f2dc';c.fillText('SYSTEM  '+(i+1)+' / '+n+'     ·     '+(Math.hypot(...index.get(name).p)*3.26156).toFixed(1)+' LIGHT-YEARS FROM THE SUN',38,h-161);
   c.font='700 46px Inter';c.fillStyle='#fff';c.fillText(name,36,h-107,w-76);
   // Resolve captions directly from the playhead. The close shot carries
   // the observation, with a short citation that survives a video export.
   const study=focus&&(!meta.mode||gas)&&typeof Evidence!=='undefined'?Evidence[focus.name]:null;
   const reveal=study?fade((u-.22)/.12)*fade((.95-u)/.12):0;
   const opacity=c.globalAlpha;
   c.font='22px Inter';c.fillStyle='#dbebff';
   if(reveal<1){
    c.globalAlpha=opacity*(1-reveal);
    c.fillText(fact(model,focus,gas),38,h-70-8*reveal,w-76)
   }
   if(reveal>0){
    c.globalAlpha=opacity*reveal;
    c.fillText(study.short,38,h-70+8*(1-reveal),w-76);
    c.fillStyle='#a0d6db';c.font='16px Inter';
    c.fillText(focus.name+'   /   '+study.credit,38,h-43,w-76)
   }
  }
  if(a>.02){c.globalAlpha=a;c.font='600 16px Inter';c.fillStyle='#cadaee';c.fillText('ILLUSTRATION   /   Enlarged bodies · compressed orbits'+(fx.Disks!==false&&typeof Disk!=='undefined'&&Disk.has(name)?' · imaged dust disk':'')+(gas?' · '+meta.status+(meta.mode==='possible'?' (hypothesis, not detected) · no gas drawn':' · colour is illustration'):''),34,38,w-68)
   // GPU path only: what the close-up draws from measurements or models.
   const note=push>.5&&typeof PlanetGL!=='undefined'&&PlanetGL.active()&&filmWords(PlanetGL.caption(focus)||'');
   if(note){c.font='14px Inter';c.fillStyle='#a0d6db';c.fillText(note,34,62,w-68)}
  }
  c.restore()
 }
 return {starFrame,hotSurface,planetFrame,spinOf,spinNote,rotationNote,rotationOf,STAR_DAYS_PER_SECOND,photosphere:p=>surface(p,true).photosphere,ready,system,create,render,sun,world,disk,featured,extremes,host:name=>index?.get(name)}
})();
