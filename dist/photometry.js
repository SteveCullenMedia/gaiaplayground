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
 // Quadratic TESS coefficients of Claret (2017, A&A 600, A30,
 // doi:10.1051/0004-6361/201629705), bilinear in Teff and log g at [M/H]=0.
 // Explorer loads the grid (limb-darkening.json); without it, or without a
 // stellar temperature, the previous assumed linear u = 0.54 stays in use.
 let table=null;
 const legacy={a:.54,b:0,linear:true,label:'assumed linear u = 0.54'};
 function limbs(grid){if(grid&&grid.teff&&grid.a)table=grid;return table}
 function load(url){
  if(!load.p)load.p=typeof fetch==='function'?fetch(url).then(r=>{if(!r.ok)throw Error();return r.json()}).then(limbs).catch(()=>{load.p=null;return null}):Promise.resolve(null);
  return load.p
 }
 function coefficients(temp,logg){
  if(!table||!(temp>0))return legacy;
  const {teff,logg:gs,a,b}=table,known=Number.isFinite(logg);
  const T=min(max(temp,teff[0]),teff.at(-1)),G=known?min(max(logg,gs[0]),gs.at(-1)):4.5;
  let i=0;while(i<teff.length-2&&teff[i+1]<T)i++;
  const ft=(T-teff[i])/(teff[i+1]-teff[i]);
  // Interpolate along log g on each Teff row, skipping untabulated nodes.
  function row(m,r){
   const pts=gs.map((g,j)=>[g,m[r][j]]).filter(v=>v[1]!=null);
   if(G<=pts[0][0])return pts[0][1];
   for(let j=1;j<pts.length;j++)if(G<=pts[j][0])return pts[j-1][1]+(pts[j][1]-pts[j-1][1])*(G-pts[j-1][0])/(pts[j][0]-pts[j-1][0]);
   return pts.at(-1)[1]
  }
  const at=m=>row(m,i)*(1-ft)+row(m,i+1)*ft;
  const edge=T!==temp||(known&&G!==logg);
  const r2=x=>Math.round(x*100)/100;
  return {a:at(a),b:at(b),teff:temp,logg:known?logg:null,edge,
   label:'quadratic a = '+r2(at(a)).toFixed(2)+', b = '+r2(at(b)).toFixed(2)+' · Claret (2017) TESS, '+Math.round(temp)+' K, log g '+(known?logg.toFixed(2):'4.5 assumed')+(edge?' (nearest grid edge)':'')}
 }
 // Host temperature and surface gravity from the planet's own catalog row,
 // else the system star. log g☉ = 4.438 (cgs).
 function limb(g){
  const p=g.p||{},s=g.star||{},temp=p.ts||s.temp,rs=p.rs||s.rs,ms=p.ms||s.ms;
  return coefficients(temp,rs>0&&ms>0?4.438+Math.log10(ms/(rs*rs)):NaN)
 }
 const ld=u=>typeof u==='number'?{a:u,b:0}:u||{a:0,b:0};
 // u: a number keeps the user's linear coefficient (0 is a uniform disk);
 // undefined uses the star's tabulated quadratic law.
 function configure(g,u){
  g.ld=u===undefined?limb(g):{a:u,b:0,linear:true,label:'linear u = '+u.toFixed(2)};
  g.u=g.ld.a+g.ld.b;g.ppm=0;g.others=[];g.contacts=[];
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
 // Integrate a limb law I(mu) = 1 - a(1-mu) - b(1-mu)^2 (b = 0: linear) with
 // its limb value and nested circular disks: blocked light is I(0)A plus the
 // integral of I'(mu) times the occulted area of the disk where the star is
 // brighter than I(mu). u is a linear coefficient or {a,b}.
 function blocked(k,d,u){
  if(!k||d>=1+k)return 0;
  const A=Sight.overlap(k,d),{a,b}=ld(u);
  if(!a&&!b)return A;
  const I=m=>1-a*(1-m)-b*(1-m)**2,slope=m=>a+2*b*(1-m);
  const l=sqrt(max(0,1-(d+k)**2)),h=sqrt(max(0,1-max(0,d-k)**2));
  let sum=0;
  for(let j=0;j<48;j++){
   const m=l+(h-l)*(j+.5)/48,r=sqrt(1-m*m);
   sum+=slope(m)*r*r*Sight.overlap(k/r,d/r)
  }
  return (I(0)*A+k*k*(I(l)-I(0))+sum*(h-l)/48)/(1-a/3-b/6)
 }
 function companion(g,t){
  if(!g.pair)return null;
  const {p,offset}=g.pair;
  const dt=t-offset;
  if(abs(dt)>p.span)return null;
  return {...at(p,dt,false),k:p.k,name:p.p.name}
 }
 function shared(q,k,b,u){
  const L=ld(u),c0=1-L.a-L.b,c1=L.a+2*L.b,c2=-L.b;
  const lo=max(-1,q.x-k,b.x-b.k),hi=min(1,q.x+k,b.x+b.k);
  if(lo>=hi)return 0;
  let s=0;
  for(let i=0;i<96;i++){
   const x=lo+(i+.5)*(hi-lo)/96,a=sqrt(1-x*x),r=sqrt(max(0,k*k-(x-q.x)**2)),z=sqrt(max(0,b.k*b.k-(x-b.x)**2));
   const y=max(-a,q.y-r,b.y-z),top=min(a,q.y+r,b.y+z);
   if(y>=top)continue;
   // I = c0 + c1 mu + c2 mu^2 with mu^2 = a^2 - y^2 along this strip.
   const F=v=>c0*v+c1*.5*(v*sqrt(max(0,a*a-v*v))+a*a*Math.asin(max(-1,min(1,v/a))))+c2*(a*a*v-v*v*v/3);
   s+=F(top)-F(y)
  }
  return s*(hi-lo)/96/pi/(1-L.a/3-L.b/6)
 }
 function loss(g,q,t,wide){
  if(!g.valid||!g.k)return null;
  const d=hypot(q.x,q.y);
  if(!q.front)return Sight.overlap(g.k,d)/(g.k*g.k)*g.ppm/1e6;
  if(g.study)return Sight.loss(g,q);
  // g.u = a + b; a copy with u: 0 is a uniform disk.
  const law=g.u?g.ld:0;
  let value=blocked(g.k,d,law);
  const b=!wide&&companion(g,t);
  if(b&&b.front)value+=blocked(b.k,hypot(b.x,b.y),law)-shared(q,g.k,b,law);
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
 return {configure,at,companions,companion,loss,forceModel,eclipse,blocked,limbs,load,coefficients,limb}
})();
