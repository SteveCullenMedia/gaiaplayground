'use strict';
// HYG 4.1 row indices for the HIP paths in Earth. The regression test checks
// every path against the HIP identifiers in the packed catalog. These are
// familiar figures on the sky, not official boundaries or physical groups.
window.Asterisms=(()=>{
 const figures=new Map([
  ['Orion',[[9,27,74,6,58,32,9],[74,30,32]]],
  ['Orion’s Belt',[[74,30,32]]],
  ['Big Dipper',[[37,81,86,242,37],[242,34,69,39]]],
  ['Little Dipper',[[47,778,637,711,1533,177,56,711]]],
  ['Cassiopeia',[[75,73,64,109,249]]],
  ['Cygnus',[[19,70,186],[149,70,214]]],
  ['Lyra',[[4,763,298,225,648,763]]],
  ['Southern Cross',[[12,25],[20,130]]],
  ['Leo',[[22,50,244,63,98,50,272,462,167]]],
  ['Scorpius',[[97,16,137,78,178,337,239,41,172,84,26]]],
  ['Canis Major',[[48,0,38,90],[23,38]]],
  ['Virgo',[[15,122,467,324]]],
  ['Summer Triangle',[[4,19,11,4]]]
 ]);
 const make=(tag,text,id)=>{
  const e=document.createElement(tag);
  if(id)e.id=id;
  if(text)e.textContent=text;
  return e
 };
 const btn=(label,fn,id)=>{
  const b=make('button',label,id);b.type='button';b.onclick=fn;return b
 };
 const panel=make('dialog','','measureDialog');
 panel.setAttribute('aria-labelledby','measureTitle');
 panel.innerHTML=`
 <div class="msHead"><h2 id="measureTitle">Constellations &amp; distances</h2><button id="msClose" aria-label="Close measurements">×</button></div>
 <div class="msBody">
  <label for="msFigure">Choose a sky pattern</label>
  <div class="msPair"><select id="msFigure"></select><button id="msShow">View in 3D</button></div>
  <p>Drag to orbit the stars. Switch to the Sun’s viewpoint to see their familiar shape.</p>
  <div class="msPair"><button id="msAdd"></button><button id="msClear">Clear all</button></div>
  <p id="msStatus" role="status"></p>
  <div id="msTable" hidden>
   <div class="msColumns"><span>Star · from Sun</span><span id="msOrigin"></span></div>
   <div id="msRows"></div>
   <p>Tap a star’s row to measure from it. Distances are straight lines in space at the displayed epoch. A line does not imply a physical association.</p>
   <button id="msLabels">Star names</button>
  </div>
  <p id="msCredit">HYG 4.1 · David Nash / Astronexus · CC BY-SA 4.0. Distances are catalog estimates and can differ between surveys.</p>
 </div>
 <div class="msPair" id="msViews"><button id="msSun">From Sun</button><button id="msFrame">Frame in 3D</button></div>`;
 document.body.append(panel);
 const launch=btn('Constellations & measure',open,'measureLaunch');
 $('looks').prepend(launch);
 const quick=btn('',open,'measureQuick'),angle=btn('From Sun',()=>changeView(!fromSun),'measureAngle');
 quick.title='Constellations and distances';$('chrome').append(quick,angle);
 for(const name of figures.keys())$('msFigure').append(make('option',name));
 let stars=[],pattern='',anchor=0,labels=true,version=0,hits=[],fromSun=false,framing=null;
 const refs=()=>stars.map(s=>s.ref);
 const object=s=>s.ref.catalog==='gaia'&&s.ref.point&&(previewStars||s.ref.key>=starCount)?{gaia:s.ref}:s.o;
 const name=s=>centerName(object(s));
 const position=s=>s.ref.catalog==='gaia'&&s.ref.point?add(s.ref.point.p,s.ref.point.v,year):centerAt(s.o);
 const length=p=>Math.hypot(...p);
 const separation=(a,b)=>length(add(a,b,-1));
 const fmt=d=>(3.26156*d).toLocaleString('en-US',{maximumFractionDigits:d<1?3:1})+' ly';
 const title=()=>pattern||(stars.length?stars.length+' marked':'Constellations & measure');
 const keys=name=>[...new Set(figures.get(name).flat())];
 function save(){return stars.length?{pattern,anchor,labels,fromSun,refs:refs()}:null}
 function valid(a){
  if(a==null)return true;
  if(a.fromSun!=null&&typeof a.fromSun!=='boolean')return false;
  if(!Array.isArray(a.refs)||a.refs.length<1||a.refs.length>16||typeof a.labels!=='boolean'||
     !Number.isInteger(a.anchor)||a.anchor<0||a.anchor>=a.refs.length)return false;
  if(!a.refs.every((r,i)=>r&&(r.catalog==='gaia'||r.point==null)&&StarLink.valid(r)&&!a.refs.slice(0,i).some(prev=>StarLink.same(r,prev))))return false;
  if(a.pattern==='')return true;
  if(!figures.has(a.pattern))return false;
  const sequence=keys(a.pattern);
  return sequence.length===a.refs.length&&sequence.every((key,i)=>a.refs[i].catalog==='hyg'&&a.refs[i].key===key)
 }
 function refresh(){
  const n=stars.length;
  put('measureQuick',title());
  quick.setAttribute('aria-label',n?title()+' · Measure distances':'Constellations & measure');
  angle.hidden=n<2;
  put('measureAngle',fromSun?'Frame in 3D':'From Sun');
  dirty=true
 }
 function clear(){
  if(fromSun)lens=1;
  version++;stars=[];pattern='';anchor=0;labels=true;fromSun=false;framing=null;hits=[];refresh();
  if(panel.open)panel.close()
 }
 async function restore(a){
  const ticket=++version;
  if(!valid(a))return false;
  if(!a){clear();return true}
  try{
   const loaded=await Promise.all(a.refs.map(async ref=>{
    const o=await StarLink.resolve(ref);
    return {ref:ref.catalog==='gaia'&&!ref.point&&o?StarLink.ref(o):ref,o}
   }));
   if(ticket!==version)return false;
   if(loaded.some(s=>!s.o))throw Error('Missing star');
   stars=loaded;({pattern,anchor,labels}=a);fromSun=false;framing=null;hits=[];
   if(pattern)$('msFigure').value=pattern;
   if(a.fromSun&&stars.length>1)frame(true);else refresh();return true
  }catch{
   if(ticket===version){
    const message='Some positions are unavailable. Check your connection or load the original sample.';
    if(panel.open)put('msStatus',message);else note(message)
   }
   return false
  }
 }
 async function show(value='Orion'){
  const norm=s=>s.toLowerCase().replace(/[^a-z]/g,'');
  const key=norm(String(value));
  const figure=[...figures.keys()].find(s=>norm(s)===key)||(key==='belt'?'Orion’s Belt':'');
  if(!figure){note('Unknown sky pattern. Choose one in Measure.');return false}
  if(panel.open)put('msStatus','Loading '+figure+'…');
  const ok=await restore({pattern:figure,refs:keys(figure).map(key=>({catalog:'hyg',key})),anchor:0,labels});
  if(ok)frame(false);
  return ok
 }
 // Near-collinear figures such as Orion have very different depths. Choose
 // an oblique camera angle that separates the closest dots at this aspect
 // ratio. Only run this small search on explicit frame requests.
 // `room` points must stay in view but are not scored; `sun` tightens the safe
 // area so no label or dot sits under the side chips and controls.
 function fitFigure(points,radius,room=[],sun=false){
  const scale=.92*Math.min(W,H),dx=sun?Math.max(W*.3,W*.5-(W<600?70:190)):Math.max(W*.21,W*.5-89),
   dy=Math.max(H*.18,H*.5-(H<560?155:W<751?282:sun?200:258));
  const offsets=[...points,...room].map(p=>add(p,base,-1));
  let best=-1;
  for(let i=0;i<48;i++)for(let j=-6;j<=6;j++){
   const a=i*Math.PI/24,b=j*.24,x=Math.sin(a),z=Math.cos(a),c=Math.cos(b),s=Math.sin(b);
   const frame=offsets.map(([u,v,w])=>[(w*x-u*z)*scale,(v*c-(u*x+w*z)*s)*scale,(u*x+w*z)*c+v*s]);
   let d=Math.max(.1,radius*1.12);
   for(const [r,t,f] of frame)d=Math.max(d,Math.abs(r)/dx-f,Math.abs(t)/dy-f);
   const xy=frame.slice(0,points.length).map(([r,t,f])=>[r/(d+f),t/(d+f)]);
   let score=0,diameter=0;
   for(const p of xy){
    let nearest=1e8;
    for(const q of xy)if(q!==p){
     const sep=(p[0]-q[0])**2+(p[1]-q[1])**2;
     nearest=Math.min(nearest,sep);diameter=Math.max(diameter,sep)
    }
    score+=Math.log(1+Math.min(10000,nearest))-Math.max(0,1-nearest/196)*4
   }
   score+=xy.length*.75*Math.log(1+diameter);
   if(score>best){best=score;yaw=a;pitch=b;dist=d}
  }
 }
 function changeView(solar){
  if(window.Desk)window.Desk.move(()=>frame(solar));else frame(solar)
 }
 function frame(solar){
  if(!stars.length)return;
  stop();pauseMotion();resetFlight();clearPick();changeCenter({free:true});
  wideOrbit=false;on('orbitAll',false);lens=1;bank=0;
  const points=stars.map(position);
  if(points.length===1)points.push([0,0,0]);
  let a=points[0],b=points[1],span=0;
  for(const x of points)for(const y of points){
   const d=separation(x,y);
   if(d>span){a=x;b=y;span=d}
  }
  if(solar&&stars.length>1){
   const axis=points.reduce((v,p)=>add(v,p,1/(length(p)||1)),[0,0,0]);
   const n=length(axis),u=axis.map(x=>x/(n||1));
   if(n<1e-6||points.some(p=>dot(p,u)<=.05)){
    note('These stars span opposite sides of the sky. Use the 3D view.');return
   }
   dist=Math.max(.1,Math.max(...points.map(length))*.55);
   base=u.map(x=>x*dist);yaw=Math.atan2(u[0],u[2]);pitch=Math.asin(clamp(u[1],-1,1));
   // Change only the field of view. Moving the eye forward would distort
   // the arrangement of close pairs, particularly the three belt stars.
   const projected=points.map(proj3().project);
   const dx=Math.max(...projected.map(p=>Math.abs(p[0]-W/2)),1);
   const dy=Math.max(...projected.map(p=>Math.abs(p[1]-H/2)),1);
   lens=clamp(Math.min(Math.max(W*.2,W/2-86)/dx,Math.max(H*.15,H/2-(H<560?151:272))/dy),.25,18)
  }else{
   // Bound every orientation by a sphere around the longest baseline.
   base=add(a,b,1).map(x=>x/2);
   // Orion is mostly depth, so frame it together with the Sun and the loaded
   // sample around it: the view then reads as "us, and how far away they are".
   const sun=pattern==='Orion',near=[];
   let shown=points;
   if(sun){
    const r=tiers[tier].radius/3.26156;
    for(const axis of [0,1,2])for(const s of [-r,r]){const p=[0,0,0];p[axis]=s;near.push(p)}
    shown=[...points,[0,0,0]];
    const all=[...shown,...near];
    base=[0,1,2].map(k=>(Math.min(...all.map(p=>p[k]))+Math.max(...all.map(p=>p[k])))/2)
   }
   const radius=Math.max(...shown.map(p=>separation(p,base)));
   dist=Math.max(.1,radius*(W<600?3.45:H<550?4.9:3.2));
   yaw=Math.atan2(b[2]-a[2],a[0]-b[0]);pitch=.14;
   if(pattern)fitFigure(shown,radius,near,sun)
  }
  fromSun=solar&&stars.length>1;
  framing={yaw,pitch,dist,base:base.slice()};
  if(panel.open)panel.close();
  $('modeHint').hidden=true;$('layers').classList.add('closed');refresh()
 }
 function mark(o){
  const ref=StarLink.ref(o);
  if(!ref)return;
  const i=stars.findIndex(s=>StarLink.same(s.ref,ref));
  if(i>=0){anchor=i;open();return}
  if(stars.length>=16){open();put('msStatus','Remove a star first. The limit is 16.');return}
  if(fromSun)lens=1;
  version++;stars.push({ref,o});pattern='';fromSun=false;refresh();open()
 }
 function button(o){
  const b=btn('Mark & measure',()=>mark(o));b.className='visitSystem';return b
 }
 function remove(i){
  if(fromSun)lens=1;
  version++;stars.splice(i,1);if(i===anchor)anchor=0;else if(i<anchor)anchor--;
  pattern='';fromSun=false;refresh();open()
 }
 function open(){
  pauseMotion();stop();
  const n=stars.length,selection=StarLink.ref(picked);
  const existing=selection&&stars.some(s=>StarLink.same(s.ref,selection));
  $('msAdd').disabled=!selection||existing||n>=16;
  put('msAdd',selection?(existing?'Marked · ':'+ ')+centerName(picked):'Select a star in Space');
  $('msClear').disabled=!n;$('msViews').hidden=$('msTable').hidden=!n;
  $('msSun').disabled=n<2;
  $('msLabels').setAttribute('aria-pressed',String(labels));
  put('msStatus',n?(pattern?pattern+' · ':'')+n+' marked · '+(year?'J'+(2017.5+year).toFixed(1):'J2017.5'):'To measure, tap a star in Space and choose Mark & measure. Repeat with a second star.');
  if(n){
   const origin=position(stars[anchor]);
   put('msOrigin','From '+name(stars[anchor]));
   $('msRows').replaceChildren();
   stars.forEach((s,i)=>{
    const p=position(s),line=make('div'),row=btn('',()=>{anchor=i;open();dirty=true});
    row.setAttribute('aria-pressed',String(anchor===i));
    const label=make('span',name(s));label.append(make('small',fmt(length(p))));
    row.append(label,make('span',i===anchor?'Origin':fmt(separation(p,origin))));
    const x=btn('×',()=>remove(i));x.setAttribute('aria-label','Remove '+name(s));
    line.append(row,x);$('msRows').append(line)
   })
  }
  if(!panel.open)panel.showModal()
 }
 $('msAdd').onclick=()=>mark(picked);
 $('msShow').onclick=()=>show($('msFigure').value);
 $('msClear').onclick=clear;$('msClose').onclick=()=>panel.close();
 $('msFrame').onclick=()=>changeView(false);$('msSun').onclick=()=>changeView(true);
 $('msLabels').onclick=()=>{labels=!labels;open();dirty=true};
 panel.addEventListener('keydown',e=>e.stopPropagation());
 panel.addEventListener('close',()=>version++);
 function draw(){
  if(!stars.length||document.body.dataset.scene!=='space'||cinema.active||observatory.active||record)return;
  if(fromSun&&framing&&(yaw!==framing.yaw||pitch!==framing.pitch||dist!==framing.dist||separation(base,framing.base)>.001)){
   lens=1;fromSun=false;dirty=true;put('measureAngle','From Sun')
  }
  const {project}=proj3(),points=stars.map(position),screen=points.map(project);
  const index=new Map(stars.map((s,i)=>[s.ref.key,i]));
  hits=[];
  ctx.save();ctx.lineJoin='round';ctx.lineWidth=1.6;ctx.strokeStyle='#8ff4d9df';
  function line(i,j){
   const a=screen[i],b=screen[j];if(!a||!b||a[0]===-1e6||b[0]===-1e6)return;
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
  }
  if(pattern){
   for(const row of figures.get(pattern))for(let i=1;i<row.length;i++)line(index.get(row[i-1]),index.get(row[i]))
  }else{
   ctx.setLineDash([4,4]);for(let i=0;i<stars.length;i++)if(i!==anchor)line(anchor,i)
  }
  ctx.setLineDash([]);ctx.font='bold 12px Inter,system-ui';ctx.textBaseline='middle';
  const boxes=[],selection=picked?.index!=null?{catalog:'gaia',key:picked.index}:StarLink.ref(picked);
  function caption(label,x,y,color){
   const w=ctx.measureText(label).width+10;
   const offsets=[[10,-10],[-w-10,9],[-w/2,-24],[-w/2,24],[10,14],[-w-10,-12]];
   for(const shift of [-32,32,-55,55,-78,78])offsets.push([19,shift],[-w-19,shift]);
   for(const [dx,dy] of offsets){
    const l=x+dx,t=y+dy-10;
    if(l<3||t<3||l+w>W-3||t+20>H-3||boxes.some(([a,b,c])=>l<a+c+2&&l+w>a-2&&Math.abs(t-b)<21))continue;
    if(screen.some(([u,v])=>u>l-8&&u<l+w+8&&v>t-8&&v<t+28))continue;
    if(!stillShot&&l+w>W-78&&Math.abs(t+10-H/2)<91)continue;
    if(Math.abs(dy)>25){
     ctx.save();ctx.strokeStyle=color;ctx.lineWidth=.75;ctx.globalAlpha=.72;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx>0?l:l+w,t+10);ctx.stroke();ctx.restore()
    }
    boxes.push([l,t,w]);
    ctx.fillStyle='#04101ee0';ctx.fillRect(l,t,w,20);
    ctx.fillStyle=color;ctx.fillText(label,l+5,t+10);return
   }
  }
  if(!pattern&&stars.length===2){
   const [[x,y],[u,v]]=screen;
   caption(fmt(separation(...points)),(x+u)/2,(y+v)/2,'#9ff9de')
  }
  screen.forEach(([x,y],i)=>{
   if(x<0||x>W||y<0||y>H)return;
   const s=stars[i],color=i===anchor?'#ffd58a':'#a6ffea';
   hits.push({x,y,s});ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);
   ctx.fillStyle='#09192d';ctx.fill();ctx.strokeStyle=color;ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,2.8,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
   if(labels&&!StarLink.same(s.ref,selection))caption(name(s),x,y,color)
  });
  if(stillShot)caption('HYG 4.1 · David Nash · CC BY-SA 4.0',10,H-86,'#dce9f7');
  ctx.restore()
 }
 const priorPick=pick;
 pick=(x,y)=>{
  if(mode&&stars.length&&document.body.dataset.scene==='space'){
   let best=15,target=null;
   for(const h of hits){
    const d=Math.hypot(h.x-x,h.y-y);
    if(d<best){best=d;target=h.s}
   }
   if(target){details(object(target));return}
  }
  priorPick(x,y)
 };
 const priorZoom=zoomAt;
 zoomAt=(factor,...args)=>{
  if(fromSun&&mode){
   lens=clamp(lens/factor,.25,30);dirty=true;return
  }
  if(!mode||(!stars.length&&!picked?.linked))return priorZoom(factor,...args);
  const limit=Math.max(550,tiers[tier]?.radius*1.24||0,hostMode?hostRadius*1.24:0,
    ...(stars.length?stars.map(s=>length(position(s))*5):[]),picked?.linked?length(centerAt(picked))*5:0);
  const next=clamp(dist*factor,.065,limit);
  priorZoom(factor,...args);dist=next
 };
 refresh();
 return {show,open,save,restore,clear,valid,draw,button,names:[...figures.keys()]}
})();
