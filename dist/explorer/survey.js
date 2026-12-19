'use strict';
const Survey=(()=>{
 const more=$('nextCone'),first=$('loadCone'),clear=$('endCone'),msg=t=>put('coneState',t);
 let target=null,request=null;
 const limit=12000;
 function url({l,b,r,after}){
  const [a,d]=transformSky(l,b,true);
  const cone=[(a+360)%360,d,r].map(n=>n.toFixed(6)).join(',');
  const query="SELECT TOP "+limit+" source_id,ra,dec,phot_g_mean_mag,phot_bp_mean_mag-phot_rp_mean_mag AS bp_rp FROM gaia.dr4lite WHERE 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',"+cone+")) AND phot_g_mean_mag IS NOT NULL AND source_id>"+after+" ORDER BY source_id ASC";
  return 'https://dc.g-vo.org/tap/sync?'+new URLSearchParams({REQUEST:'doQuery',LANG:'ADQL',FORMAT:'csv',MAXREC:limit,QUERY:query})
 }
 function reset(){
  request?.abort();request=null;
  if(target&&recent.includes(target))recent.splice(recent.indexOf(target),1);
  more.disabled=clear.disabled=true;first.disabled=false;target=null;dirty=true;
  msg('Load stars by sky position. Requests send field coordinates to GAVO.')
 }
 async function stream(start){
  if(start){
   reset();stop();
   const r=clamp(fov*.76,.04,.36);
   target={l:lon,b:lat,r,after:'0',rows:[],length:0,t:0};
   if(fov>r*1.31)fly([lon,lat,r*1.28,roll])
  }
  if(!target||request)return;
  const here=target;
  const guard=request=new AbortController(),timeout=setTimeout(()=>guard.abort(),40000);
  first.disabled=more.disabled=true;clear.disabled=false;
  msg('Loading a '+target.r.toFixed(2)+'° radius from GAVO…');
  try{
   const res=await fetch(url(here),{signal:guard.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error();
   const text=await res.text(),rows=parseField(text);
   if(here!==target)return;
   const lines=text.trim().split(/\r?\n/).slice(1);
   if(lines.length){
    const cursor=lines.at(-1).split(',')[0];
    if(!/^\d{1,19}$/.test(cursor)||BigInt(cursor)<=BigInt(here.after))throw Error();
    here.after=cursor
   }
   here.rows=here.rows.concat(rows).sort((a,b)=>a.g-b.g);
   here.length=here.rows.length;here.t=performance.now()-500;
   if(recent.includes(here))recent.splice(recent.indexOf(here),1);
   recent.unshift(here);if(recent.length>9)recent.pop();
   more.disabled=lines.length<limit||here.length>=120000;
   msg(fmtN(here.length)+' sources · '+here.r.toFixed(2)+'° radius. '+(lines.length<limit?'End of field.':more.disabled?'Memory limit. Narrow the field.':'Partial field. Load another page or zoom for faint stars.'));
   dirty=true
  }catch{if(here===target){msg('Archive unavailable. Retry or use a saved field.');more.disabled=false}}
  finally{clearTimeout(timeout);if(guard===request){request=null;first.disabled=false}}
 }
 first.onclick=()=>stream(true);more.onclick=()=>stream(false);clear.onclick=reset;
 // Adjust interactive detail without changing the selected catalog or recorded frames.
 const speed=$('speedLab'),p=document.createElement('div');
 p.innerHTML='<div class="over">Interactive detail</div><select id="fpsGoal" aria-label="Frame rate preference"><option value="0">Balanced</option><option value="55">Smooth · aim for 60 fps</option><option value="30">Detail · aim for 30 fps</option></select><p id="xBudget"></p><details><summary>Beyond 30 million</summary><p id="xForecast"></p></details>';
 speed.append(p);
 const baseline=qualityStep;
 let mean=16.7,prev=0,budget=12000000;
 const cost=n=>({buffers:(36*n+28*keepVertices)/1e6,transfer:607*n/30e6});
 const forecast=n=>{const {buffers,transfer}=cost(n);return sampleTitle(n)+' · ~'+Math.round(transfer)+' MB download / '+Math.round(buffers)+' MB buffers'};
 put('xForecast',[5e7,1e8].map(forecast).join('. ')+'. Estimates only. These sizes need spatial paging and additional data. Sky can query beyond the local volume.');
 qualityStep=()=>{
  let q=baseline();const t=performance.now(),goal=+$('fpsGoal').value;
  if(goal&&fastDraw&&!cinema?.active&&gl){
   const interval=t-prev;
   if(prev&&interval<300)mean=mean*.85+.15*interval;
   const ratio=1000/goal/mean;
   budget=clamp(budget*(ratio<.93?Math.max(.68,ratio):ratio>1.05?1.032:1),100000,Math.min(starCount,14000000));
   detailFraction=Math.min(detailFraction,budget/starCount);
   prev=t
  }else prev=0;
  return q
 };
 $('fpsGoal').onchange=()=>{budget=Math.min(starCount,12000000);mean=16.7;dirty=true};
 const sync=syncTier;
 syncTier=()=>{sync();const t=tiers[requested];put('xBudget',fmtN(t.n)+' selected · '+t.mb+' MB download. Adaptive previews restore detail when still.')};
 syncTier();
 return {url,cost}
})();
