science=(()=>{
 const layers=[
  ['All stars','Drag a box on the chart to isolate stars in 3D. Tap a bin for a smaller region.'],
  ['Red giant region','BP−RP ≥ 0.85 · absolute G < 1.5'],
  ['White dwarf candidates','−0.5 ≤ BP−RP < 1 · absolute G > 9'],
  ['Faint red stars','BP−RP ≥ 2 · absolute G > 8'],
  ['Bright blue stars','−0.5 ≤ BP−RP < 0.25 · absolute G < 2'],
  ['Fast movers','3D speed relative to the Sun ≥ 150 km/s'],
  ['Close passes','Within 10 ly of the Sun at closest approach over ±1M years. Linear estimates only.'],
  ['Within 25 ly','Solar distance below 25 ly at J2017.5'],
  ['Chart selection','']
 ];
 const chart=$('hrChart'),g=chart.getContext('2d'),box=$('discBox');
 const options=layers.map(([s],i)=>'<option value="'+i+'">'+s+'</option>');
 $('discMode').innerHTML=options.join('');
 $('csPopulation').innerHTML=options.join('');
 const name=i=>layers[i]?.[0]||'All stars';
 let index,stamp='',start,drag,loadingNow=false;
 const f=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
 const compact=()=>previewStars?null:index?.[tier];
 function metrics(s){
  const v2=s.vx*s.vx+s.vy*s.vy+s.vz*s.vz,d=Math.hypot(s.x,s.y,s.z);
  const a=-(s.x*s.vx+s.y*s.vy+s.z*s.vz)/(v2||1);
  const near=Math.hypot(s.x+s.vx*a,s.y+s.vy*a,s.z+s.vz*a)*3.26156;
  const out=['BP−RP · '+f(s.bp)+' mag','Absolute G · '+f(s.mag+5-5*Math.log10(d))+' mag','Space speed · '+f(Math.sqrt(v2))+' km/s'];
  if(v2&&Math.abs(a)<1.022712)out.push('Linear closest pass · '+f(near)+' ly · '+f(Math.round(Math.abs(a)/1.022712e-6))+' yr '+(a>0?'ahead':'ago'));
  return out
 }
 async function load(){
  if(index||loadingNow)return;
  loadingNow=true;
  try{index=await get('discovery.json');stamp='';refresh()}
  catch{put('discCount','Chart unavailable. Reopen to retry.')}
  finally{loadingNow=false}
 }
 function hrBounds(r){
  return [Math.round((r[0]+500)/60),Math.round((r[1]+500)/60),Math.round((r[2]+6)/.3),Math.round((r[3]+6)/.3)]
 }
 function selected(i,x,y){
  if(i===8){const [l,r,t,b]=hrBounds(hrBox);return x>=l&&x<r&&y>=t&&y<b}
  return i<1||i>4||Population.accept(i,x*60-470,y*.3-5.85)
 }
 function renderChart(r){
  g.setTransform(2,0,0,2,0,0);g.fillStyle='#050b16';g.fillRect(0,0,290,260);
  const peak=Math.max(...r.hist);
  g.textAlign='right';g.font='13px Inter, sans-serif';g.fillStyle='#b8cce6';
  g.fillText('Bright ↑   Absolute G',181,16);
  for(let j=0;j<=4;j++){
   g.fillText(-6+6*j,35,30+48*j);
   g.fillText((-0.5+1.2*j).toFixed(1),53+56*j,235);
   g.fillStyle='#142238';g.fillRect(40,26+48*j,224,1);g.fillRect(40+56*j,26,1,192);g.fillStyle='#bbd1e5'
  }
  for(let i=0;i<6400;i++){
   const n=r.hist[i];if(!n)continue;
   const x=i%80,y=i/80|0,strength=Math.log(1+n)/Math.log(peak+1);
   g.fillStyle=x<17?'#6eacff':x<34?'#bbeeff':x<50?'#ffdeb4':'#ff7c57';
   g.globalAlpha=(.28+.72*strength)*(selected(population,x,y)?1:.16);
   g.fillRect(40+2.8*x,26+2.4*y,2.8,2.4)
  }
  g.globalAlpha=1;
  window.HostPopulation?.plot(g);
  if(drag||population===8){
   const [l,b,t,u]=hrBounds(drag||hrBox);g.strokeStyle='#76ffdb';g.lineWidth=1.5;
   g.strokeRect(40+2.8*l,26+2.4*t,(b-l)*2.8,(u-t)*2.4)
  }
  g.textAlign='center';g.fillStyle='#c4d1e4';g.fillText('Blue   ←   BP−RP   →   Red',151,253)
 }
 function rangeLabel(){
  return f(hrBox[0]/1e3)+' ≤ BP−RP < '+f(hrBox[1]/1e3)+' · '+f(hrBox[2])+' ≤ absolute G < '+f(hrBox[3])
 }
 function refresh(){
  if(box.hidden)return;
  const key=[tier,previewStars,population,hrBox,!!index,starMode,hostMode,hostSolo,window.HostPopulation?.revision].join('/');
  if(key===stamp)return;stamp=key;
  const r=compact();$('discMode').value=population;put('discOpen',population?name(population):'Discovery layers');
  $('discList').replaceChildren();put('discRule',population===8?rangeLabel():layers[population][1]);
  $('discCSV').disabled=!r;
  window.HostPopulation?.sync();
  if(!r){put('discCount','Loading chart…');return}
  renderChart(r);
  const count=population===8?r.hist.reduce((n,v,i)=>n+(selected(8,i%80,i/80|0)?v:0),0):r.counts[population];
  put('discCount',fmtN(count)+' / '+sampleTitle(r.n)+' in sample');
  if(window.HostPopulation?.list())return;
  const extra=hostMode?(hostSolo?' Hosts only hides this layer.':' Hosts are a separate overlay.'):'';
  put('discExplain',(population<5||population===8?'Chart shows the full sample in range. Color regions are approximate. No dust correction. ':'Chart shows the full sample in range. ')+(starMode===1?'Temperature view hides missing estimates. ':'')+extra);
  if(population===8)return;
  for(const i of r.targets[population].slice(0,3)){
   const s=starInfo(i),b=document.createElement('button');
   b.textContent=(names[i]||'Gaia …'+s.id.slice(-7))+' · '+f(population===5?Math.hypot(s.vx,s.vy,s.vz):Math.hypot(s.x,s.y,s.z)*3.26156)+(population===5?' km/s':' ly');
   b.title='Visit Gaia '+s.id;
   b.onclick=()=>{details({index:i});flyTo({index:i});if(innerWidth<751)$('layers').classList.add('closed')};
   $('discList').append(b)
  }
 }
 function framePopulation(){
  stop();wideOrbit=false;on('orbitAll',false);clearPick();changeCenter(null);
  dist=(population===7?25:population===6?Math.min(400,tiers[tier].radius):tiers[tier].radius)*2.48/3.26156;
  if(window.HostPopulation&&hostsAlone()&&hostSubset.length)dist=Math.max(1,...hostSubset.map(h=>Math.hypot(...h.p)))*2.48;
  pitch=.4;yaw=.26;dirty=true
 }
 function select(i,fit=true){
  population=i;
  if(hostMode&&window.HostPopulation)updateHosts();
  else if(i&&hostMode&&hostSolo){hostSolo=false;updateHosts()}
  if(i&&starMode===1)setStyle(0);
  clearPick();refresh();if(fit)framePopulation();dirty=true
 }
 function expand(show){
  box.hidden=!show;on('discOpen',show||population>0);
  if(show){stamp='';load();refresh();$('layers').scrollTop=0}
 }
 function launch(n=0){
  pop();switchTo(1);$('layers').classList.remove('closed');expand(true);select(n)
 }
 $('toDiscovery').onclick=()=>launch(population);
 $('discOpen').onclick=()=>expand(box.hidden);
 $('discMode').onchange=e=>select(+e.target.value);
 $('discFit').onclick=framePopulation;
 $('discClear').onclick=()=>select(0,false);
 $('discCSV').onclick=()=>{
  const r=compact();if(!r)return;
  const rows=['sample_n,bp_rp_min,bp_rp_max,abs_G_min,abs_G_max,count'];
  r.hist.forEach((n,i)=>{
   const x=i%80,y=i/80|0;
   if(n)rows.push([r.n,(-.5+.06*x).toFixed(2),(-.44+.06*x).toFixed(2),(-6+.3*y).toFixed(1),(-5.7+.3*y).toFixed(1),n].join(','))
  });
  save(new Blob([rows.join('\n')],{type:'text/csv'}),'csv')
 };
 $('discCSV').title='Export the complete chart histogram as CSV';
 function cell(e){
  const b=chart.getBoundingClientRect();
  return [clamp(Math.floor(((e.clientX-b.left)*290/b.width-40)/2.8),0,79),clamp(Math.floor(((e.clientY-b.top)*260/b.height-26)/2.4),0,79)]
 }
 chart.onpointerdown=e=>{if(!compact())return;chart.setPointerCapture(e.pointerId);start=cell(e)};
 chart.onpointermove=e=>{
  if(!start||!compact())return;
  const [a,b]=start,[x,y]=cell(e);
  drag=[Math.min(a,x)*60-500,Math.max(a,x)*60-440,Math.min(b,y)*.3-6,Math.max(b,y)*.3-5.7];
  renderChart(compact())
 };
 chart.onpointerup=e=>{
  if(!start||!compact())return;
  chart.onpointermove(e);hrBox=drag;drag=start=null;select(8)
 };
 chart.onpointercancel=()=>{start=drag=null;stamp='';refresh()};
 const query=new URLSearchParams(location.search);
 if(query.has('discover'))launch(clamp(parseInt(query.get('discover'))||0,0,7));
 return {name,metrics,refresh}
})();
