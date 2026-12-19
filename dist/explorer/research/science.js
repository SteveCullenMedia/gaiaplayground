'use strict';
const Lab=(()=>{
const A=globalThis.Astronomy||require('../astro.js'),rad=Math.PI/180,day=86400000,min=60000;
const cap=(x,l,h)=>Math.max(l,Math.min(h,x)),sin=a=>Math.sin(a*rad),cos=a=>Math.cos(a*rad);
function target([name,host,ra,dec,mag,band,period,epoch,hours,depth,dp,dt,estimate,ref]){
 return {name,host,ra,dec,mag,band,period,epoch,hours,depth,dp,dt,estimate,ref,unit:[cos(dec)*cos(ra),cos(dec)*sin(ra),sin(dec)]}
}
// UTC -> BJD/TDB for planning. EQJ barycentric Earth plus the local observer.
// Use TT as TDB and a fixed contemporary TAI-UTC offset, not a future leap-second prediction.
function bjd(ms,p,s){
 const d=new Date(ms),e=A.BaryState('Earth',d),v=A.ObserverVector(d,new A.Observer(s.lat,s.lon,0),false);
 return 2440587.5+ms/day+69.184/86400+['x','y','z'].reduce((a,k,i)=>a+(e[k]+v[k])*p.unit[i],0)/A.C_AUDAY
}
function utc(j,p,s){
 let ms=(j-2440587.5)*day;
 for(let i=0;i<2;i++)ms+=(j-bjd(ms,p,s))*day;
 return Math.round(ms)
}
function horizon(p,ms,s){
 const d=new Date(ms),v=A.RotateVector(A.Rotation_EQJ_HOR(d,new A.Observer(s.lat,s.lon,0)),new A.Vector(...p.unit,A.MakeTime(d)));
 return A.HorizonFromVector(v,'normal')
}
function sky(ms,s){
 const d=new Date(ms),obs=new A.Observer(s.lat,s.lon,0);
 const eq=A.Equator('Sun',d,obs,true,true);
 return A.Horizon(d,obs,eq.ra,eq.dec).altitude
}
function separation(p,ms,s){
 const eq=A.Equator('Moon',new Date(ms),new A.Observer(s.lat,s.lon,0),false,true);
 return Math.acos(cap(sin(eq.dec)*sin(p.dec)+cos(eq.dec)*cos(p.dec)*cos(p.ra-eq.ra*15),-1,1))/rad
}
function relative(ms,s){return new Intl.DateTimeFormat('sv-SE',{timeZone:s.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(ms)}
function noon(date,zone){
 const f=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'});
 const desired=Date.parse(date+'T12:00Z');let a=desired;
 for(let i=0;i<3;i++){let t=Object.fromEntries(f.formatToParts(a).map(x=>[x.type,+x.value]));a+=desired-Date.UTC(t.year,t.month-1,t.day,t.hour,t.minute)}
 return a
}
function event(p,n,s){
 const j=p.epoch+n*p.period,mid=utc(j,p,s),err=Math.hypot(p.dt,p.dp*n)*1440;
 const half=p.hours*30,window=(half+s.pad+Math.ceil(err))*min;
 const start=mid-window,end=mid+window;
 let alt=90,sun=-90;
 if(window<12*60*min){
  const steps=Math.max(2,Math.ceil(window*2/(20*min)));
  for(let k=0;k<=steps;k++){
   const t=start+2*window*k/steps;
   sun=Math.max(sun,sky(t,s));alt=Math.min(alt,horizon(p,t,s).lat)
  }
 }else{alt=-90;sun=90}
 const moon=separation(p,mid,s),ok=alt>=s.cut&&sun<=-12;
 return {p,n,j,mid,err,half,start,end,alt,sun,moon,ok}
}
// An instrument-dependent scenario, not a certified noise model.
function scatter(p,s){return Math.hypot(.3,s.noise*50/s.ap*Math.sqrt(20/s.sec)*10**(.2*(p.mag-10)))}
function plan(all,s,from,to,only=false){
 const rows=[];
 for(const p of all){
  const lo=Math.ceil((2440587.5+from/day-.02-p.epoch)/p.period),hi=Math.floor((2440587.5+to/day+.02-p.epoch)/p.period);
  for(let n=lo;n<=hi;n++){
   const approx=(p.epoch+n*p.period-2440587.5)*day;
   if(!only&&(sky(approx,s)>-9||horizon(p,approx,s).lat<s.cut-4))continue;
   const e=event(p,n,s);
   if(e.mid<from||e.mid>=to||(!only&&!e.ok))continue;
   e.rank=p.depth/scatter(p,s)*Math.min(1,e.moon/45)*Math.max(.01,sin(e.alt))/(1+e.err/10);
   rows.push(e)
  }
 }
 return rows.sort((a,b)=>only?a.mid-b.mid:b.rank-a.rank)
}
function curve(x,half,depth){return 100-depth*cap((half-Math.abs(x))/(half*.3),0,1)}
function simulate(e,s){
 let seed=1009;
 const random=()=>((seed=seed*16807%2147483647)/2147483647),normal=()=>Math.sqrt(-2*Math.log(random()))*Math.sin(2*Math.PI*random());
 const span=e.half+s.pad+Math.min(60,Math.ceil(e.err)),data=[],sigma=scatter(e.p,s);
 for(let x=-span+s.sec/120;x<span;x+=(s.sec+2)/60){
  const cloud=1-.034*Math.exp(-(((x+e.half+s.pad*.48)/7)**2)),ref=cloud*(1+.0025*normal());
  data.push({x,y:cloud*(curve(x,e.half,e.p.depth)+sigma*normal()),ref,check:cloud*(100+.6*normal())})
 }
 return data
}
function median(a){
 if(!a.length)return NaN;
 const b=a.slice().sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i]+b[i-1])/2
}
function reduce(data,e,corr,bin=5){
 const a=data.map(r=>({x:r.x,y:r.y/(corr?r.ref:1),check:r.check/(corr?r.ref:1)})).filter(r=>Number.isFinite(r.y)&&Number.isFinite(r.x));
 const base=a.filter(r=>Math.abs(r.x)>e.half),flat=a.filter(r=>Math.abs(r.x)<.7*e.half);
 const zero=median(base.map(r=>r.y))||median(a.map(r=>r.y)),check=median(base.map(r=>r.check))||median(a.map(r=>r.check));
 if(!Number.isFinite(zero)||zero<=0)throw Error('Expected positive relative flux.');
 const bins=new Map();
 for(const r of a){
  r.y*=100/zero;r.check*=100/check;
  const key=Math.floor(r.x/bin),q=bins.get(key)||{x:0,y:0,check:0,n:0};
  q.n++;q.x+=r.x;q.y+=r.y;q.check+=r.check;bins.set(key,q)
 }
 const averaged=[...bins.values()].map(q=>({x:q.x/q.n,y:q.y/q.n,check:q.check/q.n})).sort((a,b)=>a.x-b.x);
 const enough=base.filter(r=>r.x<0).length>=3&&base.filter(r=>r.x>0).length>=3&&flat.length>=3;
 const rms=base.length>1?Math.sqrt(base.reduce((s,r)=>s+(r.y-100)**2,0)/base.length):NaN;
 return {a,averaged,enough,rms,dip:enough?100-median(flat.map(q=>q.y)):NaN}
}
function csv(text,e,s){
 const rows=text.trim().replace(/^\uFEFF/,'').split(/\r?\n/),fields=rows.shift().toLowerCase().split(',').map(a=>a.trim());
 const [key,y,ref,ck]=fields;
 if(!['minutes','utc','bjd_tdb'].includes(key)||y!=='flux'||ref&&ref!=='comparison'||ck&&ck!=='check'||fields.length>4)throw Error('Use minutes,flux or utc,flux,comparison,check. See the example.');
 const out=[];
 for(let i=0;i<rows.length;i++){
  if(!rows[i].trim())continue;
  const a=rows[i].split(',').map(x=>x.trim()),x=key==='minutes'?+a[0]:key==='utc'?(/Z$/i.test(a[0])?(Date.parse(a[0])-e.mid)/min:NaN):(+a[0]-e.j)*1440;
  if(a.length!==fields.length||!a[0]||!Number.isFinite(x)||Math.abs(x)>1440||a.slice(1).some(v=>!Number.isFinite(+v)||+v<=0))throw Error('Invalid value or time over 24 h from the selected transit on line '+(i+2)+'.');
  out.push({x,y:+a[1],ref:ref?+a[2]:1,check:ck?+a[3]:NaN})
 }
 if(out.length<2)throw Error('At least two rows required.');
 return out.sort((a,b)=>a.x-b.x)
}
return {target,bjd,utc,horizon,sky,separation,noon,relative,event,plan,scatter,curve,simulate,reduce,csv,cap,median,day,min}
})();
if(typeof module!=='undefined')module.exports=Lab;
