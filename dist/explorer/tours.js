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
  return {id:-3,name:n===1?names[0]+' · Flyby':'Worlds around other suns',caption:'',keys,route:names.slice(),subject,fx:fx||{Paths:true,Tracks:true,Gas:true,Text:true},duration:n===1?15:n<4?30:n<6?45:60,portrait,square,titles:true,color:0,light:.9,size:1,hosts:false,trails:false}
 }
 const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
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
   if(z<0)continue;
   const k=i*5;
   normal[k]=x;normal[k+1]=y;normal[k+2]=sqrt(z);
   normal[k+3]=Math.atan2(x,sqrt(z))/tau+.5;
   normal[k+4]=Math.asin(y)/Math.PI+.5;
   image.data[i*4+3]=255
  }
  const s={tile,c,image,normal};spheres.set(n,s);return s
 }
 // Periodic value noise on a rotating equirectangular map. Surface features
 // are illustrative. Spot locations, spin and palette are not observations.
 function surface(body,stellar){
  const id=(stellar?'sun/':'world/')+body.name;
  if(maps.has(id))return maps.get(id);
  const seed=Array.from(id).reduce((s,ch)=>Math.imul(s+ch.charCodeAt(0),1009),41);
  const width=stellar?576:192,height=width/2,field=new Float32Array(width*height);
  const gas=body.r>2;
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
  layer(12,6,.13);layer(36,18,.09);
  if(stellar){
   for(let i=0;i<field.length;i++)field[i]-=.43*ramp((-field[i]-.147)*17);
   layer(94,50,.12);layer(218,107,.17);layer(521,262,.20)
  }else if(gas){
   for(let i=0;i<field.length;i++){
    const lat=floor(i/width)/height,swirl=field[i]*4+.8*sin(4*tau*i/width+lat*20);
    field[i]+=.145*sin(105*lat+swirl)+.075*cos(200*lat+swirl)
   }
   layer(52,112,.10)
  }else{layer(65,32,.16);layer(173,84,.22)}
  const map={field,width,height};
  if(maps.size>=12)maps.delete(maps.keys().next().value);
  maps.set(id,map);return map
 }
 function disk(p,r,t,stellar,phase=0,light=0){
  const n=stellar?384:r>29?160:r>12?72:32;
  const mesh=sphere(n),{image,normal,c,tile}=mesh,out=image.data;
  if(mesh.last===p&&mesh.time===t&&mesh.phase===phase&&mesh.light===light)return tile;
  mesh.last=p;mesh.time=t;mesh.phase=phase;mesh.light=light;
  const {field,width,height}=surface(p,stellar);
  const spin=(stellar?.12:.39)*clamp(t,0,1),az=sqrt(max(0,1-phase*phase));
  const lx=-az*cos(light),ly=-az*sin(light),gas=p.r>2,hot=p.temp>=1400;
  const T=clamp((p.temp||5600)/100,18,300);
  const [red,green,blue]=stellar?
   [T<=66?255:329.7*(T-60)**(-.133),T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755),T>=66?255:138.52*Math.log(T-10)-305]:
   gas?(p.r>6?[239,190,139]:[115,193,237]):hot?[244,138,74]:p.flux<.5?[165,198,221]:[204,164,137];
  for(let i=0,k=0;i<out.length;i+=4,k+=5){
   if(!out[i+3])continue;
   const x=normal[k],y=normal[k+1],z=normal[k+2];
   const u=(normal[k+3]+spin)*width,ix=floor(u),j=min(height-1,floor(height*normal[k+4]))*width;
   const v=field[j+ix%width],grain=v+(field[j+(ix+1)%width]-v)*(u-ix);
   if(stellar){
    // Linear limb darkening, with a warm bright chromosphere at the edge.
    const intensity=(.43+.66*z)*(1+grain),white=max(0,intensity-.93)*85;
    out[i]=red*intensity+white;out[i+1]=green*intensity+white;
    out[i+2]=max(22,blue)*intensity+white
   }else{
    // Dot the surface normal with the 3D star direction. A continuously
    // moving terminator avoids quantized phase jumps on thin crescents.
    const incidence=x*lx+y*ly+z*phase;
    const amount=(.034+sqrt(max(0,incidence)))*(1+grain);
    const limb=1-z,rim=gas?limb**3*ramp((incidence+.16)*4)*165:0;
    const ember=hot&&!gas?max(0,grain-.08)*115:0;
    out[i]=red*amount+.43*rim+ember;
    out[i+1]=green*amount+.81*rim+ember*.25;
    out[i+2]=blue*amount+rim
   }
  }
  c.putImageData(image,0,0);
  return tile
 }
 function sun(c,p,x,y,r,t=0){
  if(!(r>0))return;
  const color=!p.temp?'255,222,181':p.temp>7200?'150,201,255':p.temp>4600?'255,186,91':'255,97,44';
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.shadowBlur=0;
  halo(c,0,0,r*5,color,[[0,.60],[.18,.33],[.26,.16],[.55,.044],[1,0]]);
  halo(c,0,0,r*1.6,color,[[0,.95],[.6,.69],[.64,.4],[.72,.12],[1,0]]);
  c.lineCap='round';
  for(let i=0;i<125;i++){
   const a=i*2.4+t*.06,len=r*(1+rand(i)**4*(.43+.11*sin(t*8+i))),b=a+.06+.15*rand(i+84);
   c.beginPath();c.moveTo(.94*r*cos(a),.94*r*sin(a));c.quadraticCurveTo(len*cos(a),len*sin(a),r*.98*cos(b),r*.98*sin(b));c.lineWidth=.5+rand(4*i)*1.4;c.strokeStyle='rgba('+color+','+(.08+.29*rand(i+8))+')';c.stroke()
  }
  for(let group=0;group<5;group++){
   const a=rand(group*9+37)*tau+t*.16;
   for(let j=0;j<9;j++){
    const sweep=.12+.13*rand(group+7)+.02*j/9,rise=r*(1.17+.12*rand(group)+.09*j/9+.03*sin(t*13+group));
    c.beginPath();c.moveTo(.96*r*cos(a),.96*r*sin(a));c.bezierCurveTo(rise*cos(a-.08),rise*sin(a-.08),rise*cos(a+sweep+.09),rise*sin(a+sweep+.09),.97*r*cos(a+sweep),.97*r*sin(a+sweep));
    c.strokeStyle='rgba('+color+','+(.025+.13*rand(j+group))+')';c.lineWidth=.45+.6*rand(j);c.stroke()
   }
  }
  c.globalCompositeOperation='source-over';
  c.drawImage(disk(p,r,t,true),-r,-r,r*2,r*2);
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle='rgba('+color+',.81)';c.lineWidth=max(1,r*.009);c.stroke();
  c.restore()
 }
 // Illustrative UV tracer for the observed escaping H envelope of GJ 436 b.
 function plume(c,x,y,r,point,t){
  c.save();c.translate(x,y);c.rotate(point);c.globalCompositeOperation='lighter';
  halo(c,0,0,r*2.4,'45,188,255',[[0,.9],[.4,.52],[1,0]]);
  for(let i=0;i<66;i++){
   const a=(2*rand(i+4)-1),wave=sin(t*9+i)*.4,l=(3+rand(i+6)*9)*r;
   const g=c.createLinearGradient(0,0,l,0);
   g.addColorStop(0,'rgba(62,195,255,.08)');g.addColorStop(.25,'rgba(49,151,246,.037)');g.addColorStop(1,'rgba(110,125,255,0)');
   c.strokeStyle=g;c.lineWidth=r*(.055+.27*rand(i+56));c.beginPath();c.moveTo(-.55*r,a*r*.82);c.bezierCurveTo(2*r,a*r*1.6,.65*l,(wave+a*1.4)*r,l,r*(a*3.5+wave+2));c.stroke()
  }
  c.restore()
 }
 function fact(model,lead,gas){
  if(gas)return 'Escaping hydrogen detected by Hubble  ·  UV illustration';
  if(!lead)return model.planets.length+' catalog planets  ·  orbital distances unavailable';
  if(model.star.name==='55 Cnc'&&lead.name==='55 Cnc e')return '55 Cnc e  ·  a year lasts '+(lead.period*24).toFixed(1)+' hours';
  if(model.star.name==='TRAPPIST-1')return 'Seven worlds  ·  inner orbit '+model.plotted[0].period.toFixed(2)+' days';
  const period=lead.period>0?(lead.period<1?(lead.period*24).toFixed(1)+' h':lead.period.toFixed(2)+' days'):'period unknown';
  return lead.name+'   /   '+(lead.periodDerived?'est. ':'')+period+'   /   '+(lead.derived?'est. ':'')+Number(lead.a.toPrecision(3))+' AU'+(lead.temp?'   /   '+Math.round(lead.temp)+' K equilibrium':'')
 }
 function render(c,w,h,f,t,titles){
  const n=f.route.length,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,name=f.route[i],model=system(name);
  if(!model)return;
  const a=ramp((u-.09)/.23)*ramp((1-u)/.18),fx=f.fx,short=Math.min(w,h),m=model.plotted;
  const focus=m.find(p=>p.name===f.subject)||m[0],gas=!!(fx.Gas&&name==='GJ 436'),single=m.length===1;
  // A continuous tracking shot, independent of atan2's branch cut. Framing
  // follows the selected orbit rather than assuming the first planet.
  const close=ramp((u-.36)/.38)*ramp((1-u)/.22),jFocus=m.indexOf(focus);
  const days=(focus?.period||1)*(.36*u+.06);
  const lead=focus?position(focus,days):[0,0],phi=Math.atan2(lead[1],lead[0]);
  const angle=-phi-.81+1.66*ramp((u-.24)/.65);
  const tilt=.33+.15*sin(u*3.1),inclination=sqrt(1-tilt*tilt);
  const zoom=(.18+.82*ramp((u-.08)/.29))*(1+close*(single?.33:1.5));
  const span=min(w*(single?.54:.61),short*.85);
  const lane=j=>single||j<0?1:.34+.66*j/max(1,m.length-1);
  const radius=focus?Math.hypot(...lead)/focus.a:1;
  const progress=single?.85:close;
  const targetLane=lane(jFocus)*radius;
  const factor=span*(.18+.82*ramp((u-.08)/.29))*min(1.02/max(.08,targetLane),
   (1-progress)+progress/(lane(jFocus)*max(.08,radius)));
  const zFocus=sin(phi+angle)*factor*targetLane;
  const perspective=z=>1/(1-min(.72,z*inclination/(short*5)));
  const dFocus=perspective(zFocus);
  const x=w*.5-cos(phi+angle)*factor*targetLane*dFocus*(single?.5:.22+.28*close);
  const y=h*.425+zFocus*tilt*dFocus*.42;
  const rStar=short*(single?(w>h?.154:.137):.066)*zoom;
  const project=(vec,p,j)=>{
   const [xx,yy]=vec,r=factor*lane(j)/p.a;
   const z=r*(xx*sin(angle)+yy*cos(angle)),d=perspective(z);
   return [x+r*(xx*cos(angle)-yy*sin(angle))*d,y-z*tilt*d,z*inclination,d]
  };
  c.save();c.shadowBlur=0;c.globalAlpha=a*.70;c.fillStyle='#020615';c.fillRect(0,0,w,h);c.globalAlpha=a;
  const planetsOnScreen=[];
  if(a>.001){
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
   const used=[];const drawOrb=({pt:[px,py,z,d],p})=>{
    const hero=p===focus;
    const r=short*zoom*(single?.061:(hero?.023:.010)+Math.min(.014,Math.sqrt(p.r||1)*.004))*d;
    if(px<-r||py<-r||px>w+r||py>h+r)return;
    const light=Math.atan2(py-y,px-x);
    if(gas&&p.name==='GJ 436 b'){
     const prev=project(position(p,days-.025*p.period),p,m.indexOf(p));
     const back=Math.atan2(prev[1]-py,prev[0]-px);
     // Illustrative combination of radial outflow and trailing gas.
     plume(c,px,py,r,Math.atan2(sin(light)+.45*sin(back),cos(light)+.45*cos(back)),u)
    }
    const phase=-z/max(.1,Math.hypot((px-x)/d,(py-y)/d,z));
    c.save();c.translate(px,py);
    if(p.r>2&&r>7){
     c.save();c.rotate(light);c.globalCompositeOperation='lighter';
     const haze=c.createRadialGradient(0,0,r*.96,0,0,r*1.15);
     haze.addColorStop(0,'#95dbffb5');haze.addColorStop(.27,'#7ecbff4a');haze.addColorStop(1,'#548fff00');
     c.beginPath();c.arc(0,0,r*1.15,Math.PI*.51,Math.PI*1.49);c.fillStyle=haze;c.fill();c.restore()
    }
    c.drawImage(disk(p,r,u,false,phase,light),-r,-r,2*r,2*r);c.restore();
    if(fx.Text&&py-r>83&&py<h-175&&px>68&&px<w-68&&!used.some(([a,b])=>Math.abs(px-a)<138&&Math.abs(py-r-b)<31)){
     used.push([px,py-r]);
     c.font='600 '+(hero?20:16)+'px Inter';c.textAlign='center';c.fillStyle=hero?'#aeffed':'#d9e9ff';c.fillText(p.name,px,py-r-13)
    }
   };
   planetsOnScreen.sort((a,b)=>a.pt[2]-b.pt[2]);
   planetsOnScreen.filter(o=>o.pt[2]<0).forEach(drawOrb);
   sun(c,model.star,x,y,rStar,u);
   planetsOnScreen.filter(o=>o.pt[2]>=0).forEach(drawOrb)
  }
  c.globalAlpha=(i===0?1:ramp(u/.075))*(i===n-1?1:ramp((1-u)/.075));c.textAlign='left';
  if(titles){
   const g=c.createLinearGradient(0,h-230,0,h);g.addColorStop(0,'#02061200');g.addColorStop(.53,'#010512a6');g.addColorStop(1,'#010512ed');c.fillStyle=g;c.fillRect(0,h-230,w,230);
   c.font='700 17px Inter';c.fillStyle='#91f2dc';c.fillText('SYSTEM  '+(i+1)+' / '+n+'     ·     '+index.get(name).d.toFixed(1)+' LIGHT-YEARS FROM THE SUN',38,h-161);
   c.font='700 46px Inter';c.fillStyle='#fff';c.fillText(name,36,h-107,w-76);
   c.font='22px Inter';c.fillStyle='#dbebff';c.fillText(fact(model,focus,gas),38,h-70,w-76)
  }
  if(a>.02){c.globalAlpha=a;c.font='600 16px Inter';c.fillStyle='#cadaee';c.fillText('ILLUSTRATION   /   Simulated view · enlarged bodies · compressed orbits'+(gas?' · UV gas in false color':''),34,38,w-68)}
  c.restore()
 }
 return {ready,system,create,render,sun}
})();
