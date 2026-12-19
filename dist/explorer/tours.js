// Positions of host stars are in parsecs. The separate planetary camera uses
// Keplerian motion, a common illustrative plane and compressed orbit spacing.
const Tours=(()=>{
 let index,planets,loading;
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
 function sun(c,p,x,y,r,t){
  const color=p.temp>7200?'150,201,255':p.temp>4600?'255,186,91':'255,97,44';
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
  halo(c,0,0,r*6,color,[[0,.68],[.16,.4],[.26,.18],[.6,.032],[1,0]]);
  halo(c,0,0,r*1.6,color,[[0,.95],[.6,.69],[.64,.4],[.72,.12],[1,0]]);
  c.lineCap='round';
  for(let i=0;i<260;i++){
   const a=i*2.4+t*.06,len=r*(1+rand(i)**4*(.58+.1*sin(t*8+i))),b=a+.06+.15*rand(i+84);
   c.beginPath();c.moveTo(.94*r*cos(a),.94*r*sin(a));c.quadraticCurveTo(len*cos(a),len*sin(a),r*.98*cos(b),r*.98*sin(b));c.lineWidth=.5+rand(4*i)*1.4;c.strokeStyle='rgba('+color+','+(.08+.29*rand(i+8))+')';c.stroke()
  }
  for(let group=0;group<6;group++){
   const a=rand(group*9+37)*tau+t*.16;
   for(let j=0;j<14;j++){
    const sweep=.12+.13*rand(group+7)+.02*j/14,rise=r*(1.17+.12*rand(group)+.09*j/14+.03*sin(t*13+group));
    c.beginPath();c.moveTo(.96*r*cos(a),.96*r*sin(a));c.bezierCurveTo(rise*cos(a-.08),rise*sin(a-.08),rise*cos(a+sweep+.09),rise*sin(a+sweep+.09),.97*r*cos(a+sweep),.97*r*sin(a+sweep));
    c.strokeStyle='rgba('+color+','+(.025+.13*rand(j+group))+')';c.lineWidth=.45+.6*rand(j);c.stroke()
   }
  }
  c.globalCompositeOperation='source-over';
  c.drawImage(observatory.filmDisk(p,r,0),-r,-r,r*2,r*2);
  c.beginPath();c.arc(0,0,r,tau*0,tau);c.strokeStyle='#fff5d494';c.lineWidth=1.4;c.stroke();
  c.restore()
 }
 // Illustrative UV tracer for the observed escaping H envelope of GJ 436 b.
 function plume(c,x,y,r,point,t){
  c.save();c.translate(x,y);c.rotate(point);c.globalCompositeOperation='lighter';
  halo(c,0,0,r*2.4,'45,188,255',[[0,.9],[.4,.52],[1,0]]);
  for(let i=0;i<125;i++){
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
  return lead.name+'   /   '+period+'   /   '+Number(lead.a.toPrecision(3))+' AU'+(lead.temp?'   /   '+Math.round(lead.temp)+' K equilibrium':'')
 }
 function render(c,w,h,f,t,titles){
  const n=f.route.length,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,name=f.route[i],model=system(name);
  if(!model)return;
  const a=ramp((u-.09)/.23)*ramp((1-u)/.18),fx=f.fx,short=Math.min(w,h),m=model.plotted;
  const focus=m.find(p=>p.name===f.subject)||m[0],gas=!!(fx.Gas&&name==='GJ 436'),single=m.length===1;
  const close=ramp((u-.49)/.28)*ramp((.97-u)/.16);
  const span=short*(w>h?.683:.446),days=(focus?.period||1)*(.3*u+.12);
  const lead=focus?Orbits.position(focus,days):[0,0],phi=Math.atan2(lead[1],lead[0]);
  const angle=(-phi-.15+.58*(u-.55))*(single?1:close)+(.4*u-.24)*(single?0:1-close);
  const tilt=.275+.2*u,zoom=(.24+.76*ramp((u-.08)/.32))*(1+close*(single?.18:1.95));
  const x=w*(.5-(single?.22:.095)*zoom),y=h*(.424+.018*sin(u*4)),rStar=short*(single?.158:.076)*zoom;
  const project=(vec,p,j)=>{
   const [xx,yy]=vec,r=span*zoom*(single?.94:.34+.66*j/Math.max(1,m.length-1))/p.a;
   const z=r*(xx*sin(angle)+yy*cos(angle)),d=1/(1-z/(short*4));
   return [x+r*(xx*cos(angle)-yy*sin(angle))*d,y-z*tilt*d,z,d]
  };
  c.save();c.globalAlpha=a*.52;c.fillStyle='#020615';c.fillRect(0,0,w,h);c.globalAlpha=a;
  const planetsOnScreen=[];
  if(a>.001){
   for(let j=0;j<m.length;j++){
    const p=m[j],pt=project(Orbits.position(p,days),p,j);
    if(fx.Paths){
     c.beginPath();
     for(let k=0;k<=160;k++){const [xx,yy]=project(Orbits.ellipse(p,tau*k/160),p,j);if(!k)c.moveTo(xx,yy);else c.lineTo(xx,yy)}
     c.lineWidth=1.25;c.strokeStyle='rgba(175,207,240,.37)';c.stroke()
    }
    if(fx.Tracks&&p.period>0){
     let prev=pt;c.lineWidth=2.5;
     for(let k=1;k<=46;k++){
      const now=project(Orbits.position(p,days-k*.0035*p.period),p,j);
      c.strokeStyle='rgba(126,247,235,'+(.9*(1-k/46))+')';c.beginPath();c.moveTo(prev[0],prev[1]);c.lineTo(now[0],now[1]);c.stroke();prev=now
     }
    }
    planetsOnScreen.push({pt,p})
   }
   const used=[];const drawOrb=({pt:[px,py,z,d],p})=>{
    const hero=p===focus;
    const r=short*zoom*(single?.061:(hero?.023:.010)+Math.min(.014,Math.sqrt(p.r||1)*.004))*d;
    if(px<-r||py<-r||px>w+r||py>h+r)return;
    const light=Math.atan2(py-y,px-x);
    if(gas&&p.name==='GJ 436 b')plume(c,px,py,r,light+.17,u);
    c.save();c.translate(px,py);c.rotate(light);
    const phase=-z/Math.max(.1,Math.hypot((px-x)/d,z));
    c.drawImage(observatory.filmDisk(p,r,phase),-r,-r,2*r,2*r);
    c.beginPath();c.arc(0,0,r,Math.PI*.56,Math.PI*1.44);c.lineWidth=1.25;c.strokeStyle='#fff5dcba';c.stroke();c.restore();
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
  c.globalAlpha=1;c.textAlign='left';
  if(titles){
   const g=c.createLinearGradient(0,h-230,0,h);g.addColorStop(0,'#02061200');g.addColorStop(.53,'#010512a6');g.addColorStop(1,'#010512ed');c.fillStyle=g;c.fillRect(0,h-230,w,230);
   c.font='700 17px Inter';c.fillStyle='#91f2dc';c.fillText('SYSTEM  '+(i+1)+' / '+n+'     ·     '+index.get(name).d.toFixed(1)+' LIGHT-YEARS FROM THE SUN',38,h-161);
   c.font='700 46px Inter';c.fillStyle='#fff';c.fillText(name,36,h-107,w-76);
   c.font='22px Inter';c.fillStyle='#dbebff';c.fillText(fact(model,focus,gas),38,h-70,w-76)
  }
  if(a>.02){c.globalAlpha=a;c.font='600 16px Inter';c.fillStyle='#cadaee';c.fillText('ILLUSTRATION   /   Enlarged bodies · compressed orbits'+(gas?' · UV gas in false color':''),34,38,w-68)}
  c.restore()
 }
 return {ready,system,create,render}
})();
