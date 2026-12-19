'use strict';
// Solve an affine map to the Gaia tangent plane centred on the selected host.
// The compact field stores west and south in degrees; TAN expects east and north.
const Astrometry=(()=>{
 const {hypot,abs,cos,sin,PI,sqrt}=Math;
 function solve(pairs,p){
  const n=pairs.length;
  if(n<4)throw Error('Match at least four stars.');
  const mean=i=>pairs.reduce((s,r)=>s+r[i],0)/n;
  const [x,y,u,v]=[0,1,2,3].map(mean);
  let xx=0,xy=0,yy=0,xu=0,xv=0,yu=0,yv=0;
  for(const [a,b,c,d] of pairs){
   xx+=(a-x)**2;xy+=(a-x)*(b-y);yy+=(b-y)**2;
   xu+=(a-x)*(c-u);xv+=(a-x)*(d-v);yu+=(b-y)*(c-u);yv+=(b-y)*(d-v)
  }
  const det=xx*yy-xy*xy;
  if(!(det>.001*(xx+yy)**2))throw Error('Use stars spread across both axes.');
  const a=(xu*yy-yu*xy)/det,b=(yu*xx-xu*xy)/det,c=(xv*yy-yv*xy)/det,d=(yv*xx-xv*xy)/det;
  const j=a*d-b*c,scale=sqrt(abs(j));
  if(!(scale>0)||abs(j)<.1*(a*a+b*b+c*c+d*d))throw Error('Inconsistent matches. Check the reference stars.');
  const err=pairs.map(([i,k,l,m])=>hypot(a*(i-x)+b*(k-y)+u-l,c*(i-x)+d*(k-y)+v-m));
  const rms=sqrt(err.reduce((s,t)=>s+t*t,0)/n);
  if(rms>2*scale||Math.max(...err)>4*scale)throw Error('Residuals exceed two pixels RMS or four pixels on a match. Check the pairs.');
  return {rms:rms*3600,scale:scale*3600,h:{CTYPE1:'RA---TAN',CTYPE2:'DEC--TAN',CRVAL1:p.ra,CRVAL2:p.dec,
   CRPIX1:x+1-(d*u-b*v)/j,CRPIX2:y+1-(-c*u+a*v)/j,CD1_1:-a,CD1_2:-b,CD2_1:-c,CD2_2:-d}}
 }
 function angular(rows){
  rows=rows.slice().sort((a,b)=>a.ms-b.ms);const rad=PI/180,dec=rows[0].dec*rad,ra=rows[0].ra,base=rows[0].ms;
  const a=rows.map(r=>[(r.ms-base)/36e5,((r.ra-ra+540)%360-180)*cos(dec)*3600,(r.dec-rows[0].dec)*3600]);
  const mean=i=>a.reduce((s,r)=>s+r[i],0)/a.length,t=mean(0);
  const denom=a.reduce((s,r)=>s+(r[0]-t)**2,0);
  if(!denom)return null;
  const slope=i=>{const m=mean(i);return a.reduce((s,r)=>s+(r[0]-t)*(r[i]-m),0)/denom};
  const east=slope(1),north=slope(2);
  return {east,north,speed:hypot(east,north),hours:a.at(-1)[0]}
 }
 // Least-squares sinusoidal scan. Designed for short exploratory light curves.
 function period(rows){
  const sub=rows.filter((_,i)=>i%Math.ceil(rows.length/1500)===0);
  const span=(sub.at(-1).x-sub[0].x)/60;
  if(sub.length<12||!(span>0))throw Error('Load at least twelve timed samples.');
  const avg=sub.reduce((s,r)=>s+r.y/r.ref,0)/sub.length;
  const data=sub.map(r=>[(r.x-sub[0].x)/(60*span)*2*PI,r.y/r.ref-avg]);
  let power=0,best=0;
  for(let i=40;i<=Math.min(2000,data.length*5);i++){
   let cc=0,ss=0,cs=0,yc=0,ys=0,c0=0,s0=0;
   for(const [x,y] of data){
    const c=cos(x*i/20),s=sin(x*i/20);
    cc+=c*c;ss+=s*s;cs+=c*s;yc+=y*c;ys+=y*s;c0+=c;s0+=s
   }
   cc-=c0*c0/data.length;ss-=s0*s0/data.length;cs-=c0*s0/data.length;
   const det=cc*ss-cs*cs;if(det<1e-6)continue;
   const score=(ss*yc*yc+cc*ys*ys-2*cs*yc*ys)/det;
   if(score>power){power=score;best=20*span/i}
  }
  if(!best)throw Error('No usable period found.');
  return best
 }
 return {solve,angular,period}
})();
if(typeof module!=='undefined')module.exports=Astrometry;
