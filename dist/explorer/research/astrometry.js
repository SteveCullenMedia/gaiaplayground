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
 // Project a small Gaia field into a frame with a usable linear TAN seed.
 function match(f,stars,p,F,h=f.h){
  if(!F.world(h,0,0))throw Error('Supply a TAN header or fit four manual pairs first.');
  const cd=h.CD1_1!=null||h.CD1_2!=null;
  const [a,b,c,d]=cd?[h.CD1_1||0,h.CD1_2||0,h.CD2_1||0,h.CD2_2||0]:
   [h.CDELT1*(h.PC1_1??1),h.CDELT1*(h.PC1_2||0),h.CDELT2*(h.PC2_1||0),h.CDELT2*(h.PC2_2??1)];
  const det=a*d-b*c,k=PI/180,t=h.CRVAL2*k;
  if(!Number.isFinite(det)||!det)throw Error('Singular seed matrix.');
  const chart={CTYPE1:'RA---TAN',CTYPE2:'DEC--TAN',CRVAL1:p.ra,CRVAL2:p.dec,CRPIX1:1,CRPIX2:1,CD1_1:-1,CD2_2:-1};
  const predicted=[];
  for(const star of stars){
   const [ra,dec]=F.world(chart,star.x,star.y),r=(ra-h.CRVAL1)*k,s=dec*k;
   const z=sin(t)*sin(s)+cos(t)*cos(s)*cos(r);
   if(!(z>0))continue;
   const u=cos(s)*sin(r)/z/k,v=(cos(t)*sin(s)-sin(t)*cos(s)*cos(r))/z/k;
   const x=h.CRPIX1-1+(d*u-b*v)/det,y=h.CRPIX2-1+(a*v-c*u)/det;
   if(x>=0&&x<f.w&&y>=0&&y<f.ht)predicted.push({x,y,star})
  }
  const hits=[];
  for(const q of predicted){
   const {x,y,star}=q;
   if(star.variable||star.d<.002||predicted.some(o=>q!==o&&hypot(o.x-x,o.y-y)<8))continue;
   try{
    const m=F.measure(f,[x,y],5);
    if(hypot(m.x-x,m.y-y)>4||hits.some(o=>hypot(m.x-o.row[0],m.y-o.row[1])<4))continue;
    hits.push({dx:m.x-x,dy:m.y-y,row:[m.x,m.y,star.x,star.y,star.index]})
   }catch{/* Ignore weak, saturated and edge sources. */}
  }
  const median=v=>v.sort((a,b)=>a-b)[v.length>>1];
  const dx=median(hits.map(h=>h.dx)),dy=median(hits.map(h=>h.dy));
  const residual=o=>hypot(o.dx-dx,o.dy-dy);
  const limit=Math.min(2,Math.max(.65,3*median(hits.map(residual))));
  const pairs=hits.filter(o=>residual(o)<=limit).map(o=>o.row);
  if(pairs.length<6)throw Error('Fewer than six consistent isolated stars. Check pointing or refine the manual fit.');
  return {pairs,solution:solve(pairs,p)}
 }
 function hostAt(host,ms){
  if(!host?.id||![host.p,host.v].every(v=>v?.length===3&&v.every(Number.isFinite))||!Number.isFinite(ms))return null;
  const epoch=2000+(ms-Date.UTC(2000,0,1,12))/31557600000;
  const [x,y,z]=host.p.map((a,i)=>a+host.v[i]*1.022712e-6*(epoch-2017.5));
  const a=-.0548755604*x+.4941094279*y-.867666149*z,b=-.8734370902*x-.44482963*y-.1980763734*z,c=-.4838350155*x+.7469822445*y+.4559837762*z;
  return {epoch,ra:(Math.atan2(b,a)*180/PI+360)%360,dec:Math.atan2(c,hypot(a,b))*180/PI}
 }
 function angular(rows){
  rows=rows.slice().sort((a,b)=>a.ms-b.ms);const rad=PI/180,dec=rows[0].dec*rad,ra=rows[0].ra,base=rows[0].ms;
  const a=rows.map(r=>[(r.ms-base)/36e5,((r.ra-ra+540)%360-180)*cos(dec)*3600,(r.dec-rows[0].dec)*3600]);
  const mean=i=>a.reduce((s,r)=>s+r[i],0)/a.length,t=mean(0);
  const denom=a.reduce((s,r)=>s+(r[0]-t)**2,0);
  if(!denom)return null;
  const slope=i=>{const m=mean(i);return a.reduce((s,r)=>s+(r[0]-t)*(r[i]-m),0)/denom};
  const east=slope(1),north=slope(2);
  const u=mean(1),v=mean(2);
  const rms=sqrt(a.reduce((sum,[h,x,y])=>sum+(x-u-(h-t)*east)**2+(y-v-(h-t)*north)**2,0)/a.length);
  return {east,north,rms,pa:(Math.atan2(east,north)*180/PI+360)%360,speed:hypot(east,north),hours:a.at(-1)[0]}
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
 return {solve,match,hostAt,angular,period}
})();
if(typeof module!=='undefined')module.exports=Astrometry;
