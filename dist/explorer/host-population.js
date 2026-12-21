'use strict';
// Shared drawing, picking, trails and Studio all use hostSubset. Keep the
// original NASA overlay when no group is selected. A group requires a verified
// source in the active Gaia sample, including for projected encounters.
window.HostPopulation=(()=>{
 const records=new WeakMap();
 let revision=0,lastGroup=0,lastBox,lastSize,rows=[],checked=0,missing=0,outside=0;
 function remember(page,i){
  if(!records.has(page))records.set(page,new Map());
  const cache=records.get(page);
  if(cache.has(i))return cache.get(i);
  const bytes=new Uint8Array(28);
  if(page.raw)bytes.set(page.raw.subarray(i*28,i*28+28));
  else{
   // Only needed when the host catalog arrived after GPU compaction.
   if(!gl||!page.gpu||gl.isContextLost())return null;
   gl.bindBuffer(gl.ARRAY_BUFFER,page.gpu);
   gl.getBufferSubData(gl.ARRAY_BUFFER,i*28,bytes)
  }
  const s=new Int16Array(bytes.buffer),v=new Float32Array(bytes.buffer);
  const d=v[0]**2+v[1]**2+v[2]**2;
  if(!(d>0&&Number.isFinite(d)))return null;
  const row={s,v,bp:s[11]*.001,abs:s[10]*.001+5-2.5*Math.log10(d)};
  cache.set(i,row);
  return row
 }
 // Retain 28 bytes of original attributes per host before dropping the CPU
 // vertex array. Never keep a whole page alive via a subarray.
 function capture(page){
  for(const i of hostLookup.keys())if(i>=page.start&&i<page.start+page.n)remember(page,i-page.start)
 }
 function stale(){return lastGroup!==population||population&&(lastSize!==starCount||lastBox!==hrBox)}
 function filter(group){
  revision++;lastGroup=population;lastBox=hrBox;lastSize=starCount;
  checked=missing=outside=0;rows=[];
  if(!hostMode||!population)return null;
  for(const h of group){
   if(!Number.isInteger(h.gi)||!h.id||!h.v){missing++;continue}
   if(previewStars||h.gi>=starCount){outside++;continue}
   const page=live.find(p=>h.gi>=p.start&&h.gi<p.start+p.n);
   if(!page){outside++;continue}
   const i=h.gi-page.start;
   if(String(page.ids[i])!==h.id){missing++;continue}
   const row=remember(page,i);
   if(!row){missing++;continue}
   checked++;
   if(Population.test(population,row.s,row.v,0,hrBox))rows.push({h,bp:row.bp,abs:row.abs})
  }
  return rows.map(r=>r.h)
 }
 function coverage(){
  if(!hostData.length)return hostLoading?'Loading hosts…':'Host catalog unavailable. Select hosts again to retry.';
  if(previewStars)return 'Waiting for the Gaia sample…';
  const parts=[checked?fmtN(checked)+' hosts checked':'No hosts could be checked'];
  if(outside)parts.push(fmtN(outside)+' outside sample');
  if(missing)parts.push(fmtN(missing)+' without a verified Gaia match');
  return parts.join(' · ')
 }
 function summary(){
  const tip=document.createElement('small');
  tip.textContent=science.name(population)+' · '+coverage();
  $('hostSummary').append(tip)
 }
 const panel=document.createElement('div');
 panel.id='groupHosts';
 panel.innerHTML=`
  <select id="groupDisplay" aria-label="Exoplanet hosts in this group">
   <option value="off">Exoplanet hosts off</option>
   <option value="both">Stars + matching hosts</option>
   <option value="only">Matching hosts only</option>
  </select>
  <div id="groupControls" hidden>
   <div class="groupLimits">
    <label>From Sun<select id="groupRadius" aria-label="Maximum host distance from the Sun">${ranges7.map(r=>'<option value="'+r+'">'+fmtN(r)+' ly</option>').join('')}</select></label>
    <label>Planets<select id="groupPlanets" aria-label="Minimum confirmed planets">${Array.from({length:7},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'+</option>').join('')}</select></label>
   </div>
   <div id="groupCount" role="status"></div>
   <div id="groupCoverage"></div>
  </div>`;
 $('discMode').after(panel);
 const display=$('groupDisplay'),radius=$('groupRadius'),minimum=$('groupPlanets');
 function sync(){
  display.value=hostMode?(hostSolo?'only':'both'):'off';
  $('groupControls').hidden=!hostMode;
  if(!hostMode)return;
  radius.value=hostRadius;minimum.value=hostMin;
  const total=hostSubset.length,planets=hostSubset.reduce((n,h)=>n+h.planets.length,0);
  const status=fmtN(total)+(total===1?' host':' hosts')+' · '+fmtN(planets)+(planets===1?' planet':' planets');
  put('groupCount',hostData.length&&!(population&&previewStars)?status:'');
  put('groupCoverage',population?coverage():hostData.length?'All hosts in range. Choose a group or drag on the chart to filter by Gaia stars.':coverage())
 }
 function change(){
  hostMode=display.value!=='off';hostSolo=display.value==='only';
  hostRadius=+radius.value||hostRadius;hostMin=+minimum.value||hostMin;
  if(hostMode)fetchHosts();
  clearPick();updateHosts();science.refresh();$('discFit').click()
 }
 display.onchange=()=>{
  radius.value=hostRadius;minimum.value=hostMin;
  change()
 };
 radius.onchange=minimum.onchange=change;
 function plot(g){
  if(!hostMode||!population)return;
  g.save();g.strokeStyle='#ffd886';g.lineWidth=1.15;
  g.beginPath();
  for(const {bp,abs} of rows){
   const x=40+(bp+.5)*224/4.8,y=26+(abs+6)*8;
   if(x<40||x>=264||y<26||y>=218)continue;
   g.moveTo(x+2.2,y);g.arc(x,y,2.2,0,2*Math.PI)
  }
  g.stroke();g.restore()
 }
 function exportHosts(){
  const lines=['host,planet_count,distance_ly,gaia_source_id,bp_rp,absolute_g,sample_n'];
  for(const {h,bp,abs} of rows)lines.push(['"'+h.name.replaceAll('"','""')+'"',h.planets.length,h.d,h.id,bp.toFixed(3),abs.toFixed(5),starCount].join(','));
  save(new Blob([lines.join('\n')],{type:'text/csv'}),'csv')
 }
 function list(){
  if(!hostMode)return false;
  const box=$('discList');
  const add=(label,fn)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;box.append(b)
  };
  const info=['Chart shows the full sample in range.'];
  if(population){
   if(rows.length)info.push('Gold rings mark matching hosts in chart range.');
   else if(checked)info.push('No matches among the hosts checked. Try widening the limits or selection.');
   if(population<=4||population===8)info.push('Color regions are approximate, without dust correction.');
   if(!rows.length&&hostRadius<ranges7.at(-1)){
    add('Search to '+fmtN(ranges7.at(-1))+' ly',()=>{radius.value=ranges7.at(-1);change()})
   }
   if(outside){
    const sample=document.createElement('select');sample.setAttribute('aria-label','Load a larger Gaia sample');
    sample.innerHTML='<option value="">Larger Gaia sample…</option>'+tiers.map((t,i)=>i>tier&&t.n<=1e7?'<option value="'+i+'">'+sampleTitle(t.n)+' · '+t.mb+' MB</option>':'').join('');
    sample.onchange=()=>{if(sample.value)requestTier(+sample.value)};
    box.append(sample)
   }
   if(rows.length)add('Export matching hosts · CSV',exportHosts)
  }
  put('discExplain',info.join(' '));
  let shown=0;
  function more(){
   for(const h of hostSubset.slice(shown,shown+6)){
    const n=h.planets.length;
    add(hostName(h)+' · '+n+(n===1?' planet':' planets')+' · '+Math.round(h.d)+' ly',()=>{
     details({host:h});flyTo({host:h});if(innerWidth<751)$('layers').classList.add('closed')
    })
   }
   shown+=6;
   if(shown<hostSubset.length)add('More hosts',e=>{e.currentTarget.remove();more()})
  }
  more();return true
 }
 // A shared group link must work without opening Space first.
 const open=()=>{
  const link=ExplorerURL.launch.discover;
  if(link&&ranges7.includes(link.hosts)){
   hostRadius=link.hosts;
   hostMin=clamp(link.min,1,7);
   hostMode=true;hostSolo=link.only;
   fetchHosts()
  }
 };
 if(typeof ExplorerURL!=='undefined')open();else document.addEventListener('DOMContentLoaded',open,{once:true})
 return {capture,filter,stale,summary,sync,plot,list,get revision(){return revision}}
})();
if(hostMode)updateHosts();
window.HostPopulation.sync();
