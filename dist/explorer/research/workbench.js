'use strict';
const Workbench=(()=>{
 const {min,max,hypot,sqrt,abs}=Math;
 function forecast(e,s){
  // Conditional power under a one-sided 3-sigma depth test, with a fixed noise floor.
  const suggestion=[5,10,20,30,60,90,120].filter(t=>t<=min(120,e.half*6,35*(50/s.ap)**2*10**(.4*(e.p.mag-10)))) .at(-1)||5;
  const cadence=s.sec+2;
  const inside=Math.floor(2*e.half*60/cadence),outside=Math.floor(2*s.pad*60/cadence);
  const sigma=Lab.scatter(e.p,s)*sqrt(1/max(1,inside)+1/max(1,outside));
  const snr=.85*e.p.depth/hypot(sigma,.15),x=(snr-3)/sqrt(2),t=1/(1+.3275911*abs(x));
  const erf=Math.sign(x)*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x));
  return {suggestion,snr,power:e.ok&&min(inside,outside)>5?(1+erf)/2:null,inside}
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
   timing.push({cycle,offset:fit.ok?fit.offset:null,error:fit.ok?fit.timeErr:null,note:fit.ok?fit.cautions.join(' · '):fit.why})
  }
  return {curve:Array.from(bins,([i,v])=>[i*5+2.5,Lab.median(v),v.length]).sort((a,b)=>a[0]-b[0]),timing:timing.sort((a,b)=>a.cycle-b.cycle)}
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
 return {forecast,field,candidates,stack,template}
})();
