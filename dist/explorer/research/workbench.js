'use strict';
const Workbench=(()=>{
 const {min,max,hypot,sqrt,abs}=Math;
 function forecast(e,s,scenario={}){
  const overhead=scenario.overhead??2,keep=(100-(scenario.lost??0))/100;
  const floor=scenario.floor??.15,ext=scenario.ext??0;
  const airmass=1/Math.sin(max(12,e.alt||12)*Math.PI/180);
  const attenuation=10**(-.4*ext*(airmass-1));
  const sky=scenario.sky??1;
  const extra=sqrt(1+(sky-1)*.12*10**(.4*(e.p.mag-10)))/sqrt(attenuation);
  const noise=Lab.scatter(e.p,s)*extra;
  const limit=35*(50/s.ap)**2*10**(.4*(e.p.mag-10));
  const span=min(e.half*6,limit,120);
  // Conditional power under a one-sided 3-sigma depth test, with a fixed noise floor.
  const suggestion=[1,2,3,5,10,15,20,30,45,60,90,120].filter(t=>t<=span).at(-1)||1;
  const cadence=s.sec+overhead;
  const inside=Math.floor(2*e.half*60*keep/cadence),outside=Math.floor(2*s.pad*60*keep/cadence);
  const sigma=noise*sqrt(1/max(1,inside)+1/max(1,outside));
  const snr=.85*e.p.depth/hypot(sigma,floor),x=(snr-3)/sqrt(2),t=1/(1+.3275911*abs(x));
  const erf=Math.sign(x)*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x));
  return {suggestion,snr,noise,inside,outside,airmass,attenuation,overhead,floor,keep,sky,limit,power:e.ok&&min(inside,outside)>5?(1+erf)/2:null}
 }
 function field(files,host){
  if(!files||!files[0][host])return [];
  const v=new DataView(files[1],...files[0][host]),a=[];
  for(let i=0;i<v.byteLength;i+=6){
   const x=v.getInt16(i,true)/36000,y=v.getInt16(i+2,true)/36000,b=v.getUint8(i+4);
   a.push({x,y,d:hypot(x,y),index:1+i/6,mag:(b&127)/8,variable:b>=128,color:v.getInt8(i+5)/25})
  }
  return a
 }
 function candidates(stars,s,mag,angle=0){
  const target=stars.find(a=>a.d<.002);
  const rank=a=>abs(a.mag-(target?.mag??mag))+.8*abs(a.color-(target?.color??1))+a.d;
  return stars.filter(a=>a.d>.012&&!a.variable&&a.color> -5&&abs(a.x*Math.cos(angle)-a.y*Math.sin(angle))<s.width*.44&&abs(a.y*Math.cos(angle)+a.x*Math.sin(angle))<s.height*.44&&!stars.some(b=>b!==a&&hypot(b.x-a.x,b.y-a.y)<.008)).sort((a,b)=>rank(a)-rank(b))
 }
 function stack(groups,e){
  const bins=new Map(),timing=[];
  for(const [cycle,rows] of groups){
   let d;try{d=Lab.reduce(rows,e,false,5)}catch{continue}
   if(!d.enough)continue;
   for(const p of d.averaged){
    const key=Math.floor(p.x/5),bin=bins.get(key)||[];
    bin.push(p.y);bins.set(key,bin)
   }
   const fit=TransitTools.fit(d.a,e.half,true);
   timing.push({cycle,usable:!!fit.usable,offset:fit.ok?fit.offset:null,error:fit.ok?fit.timeErr:null,note:fit.ok?fit.cautions.join(' · '):fit.why})
  }
  return {curve:Array.from(bins,([i,v])=>[i*5+2.5,Lab.median(v),v.length]).sort((a,b)=>a[0]-b[0]),timing:timing.sort((a,b)=>a.cycle-b.cycle)}
 }
 // Orthogonalize cycle and intercept before estimating the linear timing drift.
 function trend(timing){
  const rows=timing.filter(r=>r.usable&&Number.isFinite(r.offset)&&Number.isFinite(r.error)&&r.error>0);
  if(rows.length<3)return null;
  const weight=r=>1/r.error**2,sum=fn=>rows.reduce((a,r)=>a+fn(r)*weight(r),0);
  const pivot=sum(r=>r.cycle)/sum(()=>1),mean=sum(r=>r.offset)/sum(()=>1);
  const norm=sum(r=>(r.cycle-pivot)**2);if(!(norm>0))return null;
  const slope=sum(r=>(r.cycle-pivot)*(r.offset-mean))/norm;
  const residuals=rows.map(r=>[r.cycle,r.offset-mean-slope*(r.cycle-pivot)]);
  const rms=sqrt(residuals.reduce((a,[,y])=>a+y*y,0)/rows.length);
  return {pivot,mean,slope,rms,residuals,formalError:sqrt(1/norm)}
 }
 function validateCheck(rows,half){
  const a=rows.filter(q=>Number.isFinite(q.check)&&q.ref>0&&abs(q.x)>half).sort((a,b)=>a.x-b.x);
  const before=a.filter(r=>r.x<0),after=a.filter(r=>r.x>0);
  if(min(before.length,after.length)<4)return null;
  const ratio=r=>r.check/r.ref,base=Lab.median(a.map(ratio));
  if(!(base>0))return null;
  const drift=100*(Lab.median(after.map(ratio))-Lab.median(before.map(ratio)))/base;
  const noise=148.26*Lab.median(a.map(r=>abs(ratio(r)-base)))/base;
  return {drift,noise,n:a.length,flag:abs(drift)>max(.1,3*noise*sqrt(1/before.length+1/after.length))}
 }
 function template(p,planet){
  if(!planet)return null;
  const sys=Orbits.system({name:p.host,planets:[p.name]},{[p.name]:planet});
  const g=Photometry.configure(Sight.geometry(sys.star,sys.planets[0]));
  if(!g.valid||!g.through||!g.unit)return null;
  const mid=Photometry.forceModel(g,0,true);
  if(!(mid>0))return null;
  return (x,half,depth)=>100-depth*Photometry.forceModel(g,x/half*g.unit/2,true)/mid
 }
 return {forecast,trend,validateCheck,field,candidates,stack,template}
})();
