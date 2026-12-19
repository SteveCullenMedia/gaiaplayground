// Distances in stellar radii. Times in days from the selected inferior conjunction.
const Photometry=(()=>{
 const tau=2*Math.PI,pi=Math.PI,{cos,sin,sqrt,abs,hypot,min,max}=Math;
 function position(g,t){
  const M=g.M+tau*t/g.period,e=g.e;
  let E=M;
  if(e>.8)E+=Math.sign(sin(E))*.8;
  for(let i=0;i<14;i++){const step=(E-e*sin(E)-M)/(1-e*cos(E));E-=step;if(abs(step)<1e-12)break}
  const x=g.a*(cos(E)-e),y=g.a*sqrt(1-e*e)*sin(E);
  const z=x*g.sw+y*g.cw;
  return {x:y*g.sw-x*g.cw,y:-g.ci*z,front:z>=0}
 }
 function configure(g,u=.54){
  g.u=u;g.ppm=0;g.others=[];g.contacts=[];
  if(!g.valid)return g;
  const w=OrbitData.angles[g.p.name];
  g.e=Number.isFinite(w)&&!g.assume&&g.a*(1-g.p.ecc)>1?g.p.ecc:0;
  const omega=g.e?w*pi/180:0,nu=pi/2-omega;
  g.sw=sin(omega);g.cw=cos(omega);
  const E=Math.atan2(sqrt(1-g.e*g.e)*sin(nu),g.e+cos(nu));
  g.M=E-g.e*sin(E);
  const r=g.a*(1-g.e*g.e)/(1+g.e*g.sw);
  g.ci=min(1,g.b/(g.known||g.assume?r:g.a));g.b=r*g.ci;
  const sep=t=>{const q=position(g,t);return q.front?hypot(q.x,q.y):Infinity};
  g.through=!!g.k&&g.b<1+g.k;
  if(!g.through){g.duration=g.unit=0;g.span=g.period;return g}
  // Find limb crossings independently on each side of conjunction.
  function contact(sign,radius){
   if(g.b>=radius)return null;
   let lo=0,hi=g.period/100000;
   while(hi<g.period/2&&sep(sign*hi)<radius)hi*=1.35;
   for(let i=0;i<36;i++){const m=(lo+hi)/2;if(sep(sign*m)<radius)lo=m;else hi=m}
   return sign*hi
  }
  g.contacts=[contact(-1,1+g.k),contact(-1,1-g.k),0,contact(1,1-g.k),contact(1,1+g.k)];
  g.unit=g.contacts[4]-g.contacts[0];
  if(!g.measured)g.duration=g.unit;
  g.span=min(g.period,max(-g.contacts[0],g.contacts[4])*3.3*g.duration/g.unit);
  return g
 }
 function at(g,t,wide){return position(g,t*(wide||!g.duration?1:g.unit/g.duration))}
 function companions(g,others){
  const times=OrbitData.epochs[g.p.name];
  if(!times||!g.through)return null;
  const [epoch,period]=times;
  let best=null;
  for(const p of others){
   if(!p.through||p.p===g.p)continue;
   const ep=OrbitData.epochs[p.p.name];if(!ep)continue;
   const start=Math.round((2461400-epoch)/period);
   for(let i=-256;i<=256;i++){
    const mid=epoch+(start+i)*period;
    const offset=ep[0]+Math.round((mid-ep[0])/ep[1])*ep[1]-mid;
    if(abs(offset)>.44*(g.duration+p.duration))continue;
    const score=abs(offset)/g.duration+abs(i)*.00025;
    if(!best||score<best.score)best={p,offset,score,mid}
   }
  }
  return best
 }
 // Integrate a linear limb law using its uniform component and nested circular disks.
 function blocked(k,d,u){
  if(!k||d>=1+k)return 0;
  const A=Sight.overlap(k,d);
  if(!u)return A;
  const l=sqrt(max(0,1-(d+k)**2)),h=sqrt(max(0,1-max(0,d-k)**2));
  let sum=0;
  for(let j=0;j<48;j++){
   const r=sqrt(1-(l+(h-l)*(j+.5)/48)**2);
   sum+=r*r*Sight.overlap(k/r,d/r)
  }
  return ((1-u)*A+u*(l*k*k+sum*(h-l)/48))/(1-u/3)
 }
 function companion(g,t){
  if(!g.pair)return null;
  const {p,offset}=g.pair;
  const dt=t-offset;
  if(abs(dt)>p.span)return null;
  return {...at(p,dt,false),k:p.k,name:p.p.name}
 }
 function shared(q,k,b,u){
  const lo=max(-1,q.x-k,b.x-b.k),hi=min(1,q.x+k,b.x+b.k);
  if(lo>=hi)return 0;
  let s=0;
  for(let i=0;i<96;i++){
   const x=lo+(i+.5)*(hi-lo)/96,a=sqrt(1-x*x),r=sqrt(max(0,k*k-(x-q.x)**2)),z=sqrt(max(0,b.k*b.k-(x-b.x)**2));
   const y=max(-a,q.y-r,b.y-z),top=min(a,q.y+r,b.y+z);
   if(y>=top)continue;
   const F=v=>v*(1-u)+u*.5*(v*sqrt(max(0,a*a-v*v))+a*a*Math.asin(max(-1,min(1,v/a))));
   s+=F(top)-F(y)
  }
  return s*(hi-lo)/96/pi/(1-u/3)
 }
 function loss(g,q,t,wide){
  if(!g.valid||!g.k)return null;
  const d=hypot(q.x,q.y);
  if(!q.front)return Sight.overlap(g.k,d)/(g.k*g.k)*g.ppm/1e6;
  if(g.study)return Sight.loss(g,q);
  let value=blocked(g.k,d,g.u);
  const b=!wide&&companion(g,t);
  if(b&&b.front)value+=blocked(b.k,hypot(b.x,b.y),g.u)-shared(q,g.k,b,g.u);
  return min(1,max(0,value))
 }
 function forceModel(g,t,wide){return loss(g,at(g,t,wide),t,wide)}
 function eclipse(g){
  if(!g.valid||!g.k)return null;
  const nu=1.5*pi-Math.atan2(g.sw,g.cw),E=Math.atan2(sqrt(1-g.e*g.e)*sin(nu),g.e+cos(nu));
  const t=((E-g.e*sin(E)-g.M+tau*3)%tau)/tau*g.period;
  const q=position(g,t);
  return hypot(q.x,q.y)<1+g.k?t:null
 }
 return {configure,at,companions,companion,loss,forceModel,eclipse,blocked}
})();
