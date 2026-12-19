'use strict';
// Small, inspectable TESS SPOC reader. Only TIME (BTJD), PDCSAP_FLUX and QUALITY
// from the first LIGHTCURVE extension are used. Never infer the target from a filename.
const TransitTools=(()=>{
 const limit=(x,a,b)=>Math.min(b,Math.max(x,a));
 const med=a=>{if(!a.length)return NaN;const s=[...a].sort((a,b)=>a-b),n=s.length>>1;return s.length%2?s[n]:(s[n-1]+s[n])/2};
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const rms=a=>Math.sqrt(mean(a.map(v=>v*v)));
 function tess(buffer,tic,p){
  const err=m=>{throw Error(m)},d=new DataView(buffer),decode=new TextDecoder('ascii');
  let start=0;
  function header(){
   const a=Object.create(null);
   for(let off=start;off<Math.min(start+288000,d.byteLength-79);off+=80){
    const s=decode.decode(new Uint8Array(buffer,off,80)),k=s.slice(0,8).trim();
    if(k==='END'){start=Math.ceil((off+80)/2880)*2880;return a}
    if(s[8]!=='=')continue;
    const raw=s.slice(10).trim();
    a[k]=raw.startsWith("'")?raw.split("'")[1].trim():Number(raw.split('/')[0].trim())
   }
   err('Missing FITS header.')
  }
  const h=header();
  if(h.NAXIS!==0||h.TELESCOP!=='TESS'||!Number.isSafeInteger(h.SECTOR))err('Select a TESS SPOC light curve FITS product.');
  if(!tic||String(h.TICID)!==String(tic))err('TIC identifier does not match this target.');
  const a=header(),n=a.NAXIS2,w=a.NAXIS1;
  if(a.XTENSION!=='BINTABLE'||a.EXTNAME!=='LIGHTCURVE'||a.TIMESYS!=='TDB'||a.BJDREFI!==2457000||a.TIMEUNIT!=='d'||a.BJDREFF!==0||a.TICID!==h.TICID||a.SECTOR!=null&&a.SECTOR!==h.SECTOR)err('Unsupported TESS time or table format.');
  if(!Number.isSafeInteger(n)||n<1||n>300000||!Number.isSafeInteger(w)||w<16||start+n*w>d.byteLength||!(a.TFIELDS>0&&a.TFIELDS<=128))err('Incomplete light curve table.');
  const index=Object.create(null);let offset=0;
  for(let i=1;i<=a.TFIELDS;i++){
   const m=/^(\d*)([DEJIKB])$/.exec(a['TFORM'+i]);
   if(!m)err('Unsupported FITS column.');
   index[a['TTYPE'+i]]={offset,type:a['TFORM'+i]};
   offset+=Number(m[1]||1)*({D:8,E:4,J:4,I:2,K:8,B:1})[m[2]]
  }
  if(offset!==w||index.TIME?.type!=='D'||index.PDCSAP_FLUX?.type!=='E'||index.QUALITY?.type!=='J')err('Missing SPOC flux or quality column.');
  const windows=new Map(),half=p.hours*30,extent=Math.min(p.period*720-.01,half+60);
  for(let i=0;i<n;i++){
   const pos=start+i*w;
   if(d.getInt32(pos+index.QUALITY.offset)!==0)continue;
   const time=2457000+d.getFloat64(pos+index.TIME.offset),y=d.getFloat32(pos+index.PDCSAP_FLUX.offset);
   if(!(y>0)||!Number.isFinite(time+y))continue;
   const cycle=Math.round((time-p.epoch)/p.period),x=1440*(time-(p.epoch+p.period*cycle));
   if(Math.abs(x)>extent)continue;
   if(!windows.has(cycle))windows.set(cycle,[]);
   windows.get(cycle).push([+x.toFixed(4),y])
  }
  const events=[];
  for(const [cycle,values] of windows){
   const left=values.filter(([x])=>x< -half),right=values.filter(([x])=>x>half);
   if(Math.min(left.length,right.length)<8||values.filter(([x])=>Math.abs(x)<half).length<8)continue;
   const base=med([...left,...right].map(q=>q[1]));
   const rows=values.map(([x,f])=>[x,+(100*f/base).toFixed(6)]);
   if(rows.some(([x],i)=>i>0&&(x<=rows[i-1][0]||x-rows[i-1][0]>6.1)))continue;
   events.push({cycle,rows})
  }
  if(!events.length)err('No complete transits with clean baselines in this sector.');
  return {sector:h.SECTOR,events}
 }
 // Fit an intercept, optional linear baseline and signed fractional depth for each template.
 // Search a bounded set of centres and durations. Report conditional errors only.
 function fit(rows,half,slope=true){
  const no=why=>({why,ok:false});
  if(!Number.isFinite(half)||half<=0)return no('Invalid duration.');
  let a=rows.filter(v=>Number.isFinite(v.x+v.y)&&Math.abs(v.x)<=half+120).sort((a,b)=>a.x-b.x);
  if(a.length<24)return no('Collect at least 24 measurements across the transit and baseline.');
  const profile=a.length>2500;
  if(profile){
   const b=new Map(),step=(half+120)/1000;
   for(const r of a){
    const k=Math.floor(r.x/step),v=b.get(k)||{x:0,y:0,n:0};v.n++;v.x+=r.x;v.y+=r.y;b.set(k,v)
   }
   a=[...b.values()].map(v=>({x:v.x/v.n,y:v.y/v.n}))
  }
  const left=a.filter(r=>r.x< -half),right=a.filter(r=>r.x>half);
  if(Math.min(left.length,right.length)<5||!left.length||a.filter(r=>Math.abs(r.x)<.7*half).length<5||left[0].x> -half-8||right.at(-1).x<half+8)return no('Need both baselines and at least five points inside the transit.');
  const diffs=a.slice(1).map((r,i)=>r.x-a[i].x),cadence=med(diffs);
  if(diffs.some(d=>d<=0))return no('Duplicate time stamps. Check the input series.');
  if(Math.max(...diffs)>Math.max(6,half*.38)||cadence>half*.27)return no('A gap or coarse cadence leaves the transit poorly sampled.');
  const mid=mean(a.map(v=>v.x)),avg=mean(a.map(v=>v.y)),n=a.length;
  const x=Float64Array.from(a,r=>r.x),y=Float64Array.from(a,r=>r.y-avg);
  let xx=0,xy=0,yy=0;
  for(let i=0;i<n;i++){xx+=(x[i]-mid)**2;xy+=(x[i]-mid)*y[i];yy+=y[i]*y[i]}
  const drift=slope?xy/xx:0;
  function solve(delta,h){
   let z=0,zz=0,xz=0,yz=0;
   for(let i=0;i<n;i++){
    const t=limit((h-Math.abs(x[i]-delta))/(.3*h),0,1);
    z+=t;zz+=t*t;xz+=t*(x[i]-mid);yz+=t*y[i]
   }
   const norm=zz-z*z/n-(slope?xz*xz/xx:0);
   if(norm<=1e-8)return {loss:Infinity};
   const drop=(drift*xz-yz)/norm,gradient=drift+(slope?drop*xz/xx:0);
   return {delta,h,drop,gradient,level:avg+drop*z/n,loss:Math.max(0,yy-drift*xy-drop*drop*norm),norm}
  }
  const range=Math.min(30,.4*half),step=range/30;
  let best={loss:Infinity};
  const fits=[];
  for(let k=-30;k<=30;k++){
   let v={loss:Infinity};
   for(let j=-8;j<=8;j++){
    const trial=solve(k*step,half*(1+j*.025));
    if(trial.loss<v.loss)v=trial
   }
   fits.push(v);if(v.loss<best.loss)best=v
  }
  if(!Number.isFinite(best.loss)||best.drop<=0)return no('No downward template supported. Check the target and baseline.');
  const prediction=t=>best.level+best.gradient*(t-mid)-best.drop*limit((best.h-Math.abs(t-best.delta))/(.3*best.h),0,1);
  const residual=a.map(r=>[r.x,r.y-prediction(r.x)]),sigma=Math.sqrt(best.loss/(n-(slope?5:4)));
  const depthErr=sigma/Math.sqrt(best.norm),strength=best.drop/Math.max(depthErr,1e-9);
  const bound=best.h<=half*.801||best.h>=half*1.199||Math.abs(best.delta)>=range*.999;
  const band=fits.filter(v=>v.loss<=best.loss+sigma*sigma);
  const timeErr=Math.max(step/2,...band.map(v=>Math.abs(v.delta-best.delta)));
  const timing=strength>=5&&!bound&&timeErr<range*.75&&band.every(v=>Math.abs(v.delta)<range*.999);
  let serial=0;for(let j=1;j<n;j++)serial+=residual[j][1]*residual[j-1][1];
  const corr=serial/Math.max(1e-14,best.loss);
  const cautions=[];
  if(strength<5)cautions.push('Weak depth relative to scatter');
  if(bound)cautions.push('Fit reached the search boundary');
  if(Math.abs(corr)>.35)cautions.push('Correlated residuals');
  if(!timing)cautions.push('Timing withheld');
  const usable=timing&&Math.abs(corr)<=.35;
  return {ok:true,usable,depth:best.drop,depthErr,duration:best.h*2,offset:timing?best.delta:null,timeErr:timing?timeErr:null,sigma,corr,cautions,profile,residual,curve:a.map(r=>[r.x,prediction(r.x)])}
 }
 function diagnostics(a,e){
  const base=a.filter(r=>Math.abs(r.x)>e.half),before=base.filter(r=>r.x<0),after=base.length-before.length;
  const check=base.filter(v=>Number.isFinite(v.check)).map(v=>v.check-100);
  const spacing=a.slice(1).map((r,i)=>r.x-a[i].x);
  const scatter=rms(base.map(v=>v.y-100)),refNoise=rms(check);
  const cadence=med(spacing);
  return {before:before.length,after,scatter,refNoise,cadence,gap:spacing.reduce((x,y)=>Math.max(x,y),0)}
 }
 return {fit,diagnostics,tess,med}
})();
if(typeof module!=='undefined')module.exports=TransitTools;
