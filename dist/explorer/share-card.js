// Still share card (task 071): the current film picture beside a short list of facts, each with its evidence label,
// the film's source credits and the Gaia Explorer mark. Nothing here computes a new scientific value: every number
// is the film's own catalog or ephemeris value, and a missing value reads "Unknown", with no evidence label.
const ShareCard=(()=>{
 const TONE={measured:'#9cecdc',derived:'#ffdf99',hypothesis:'#ffb4a8',illustration:'#c9b8ff',unknown:'#a2b6cc'};
 const LABEL={measured:'Measured',derived:'Derived',hypothesis:'Hypothesis',illustration:'Illustration',unknown:'Not known'};
 const LY=3.26156;
 const num=(v,digits=4)=>Number(v.toPrecision(digits)).toLocaleString('en-US',{maximumSignificantDigits:digits});
 const has=v=>Number.isFinite(v)&&v>0;
 const fact=(kind,name,value)=>({kind,name,value});
 const unknown=name=>fact('unknown',name,'Unknown');
 const known=(v,kind,name,text)=>has(v)?fact(kind,name,text(v)):unknown(name);
 const distance=(p,name='Distance from the Sun')=>known(Math.hypot(...(p||[]))*LY,'measured',name,v=>num(v)+' light-years');

 function planetRows(planet){
  const msini=planet.via==='Msini',estimatedMass=planet.via==='M-R relationship';
  return [
   known(planet.period,planet.periodDerived?'derived':'measured','Orbital period',v=>num(v,6)+' days'),
   known(planet.r,planet.estimated?'derived':'measured','Radius',v=>num(v,3)+' R⊕'+(planet.estimated?' (estimated)':'')),
   known(planet.mass,estimatedMass?'derived':'measured',msini?'Minimum mass':'Mass',v=>num(v,3)+' M⊕'+(estimatedMass?' (estimated)':'')),
   known(planet.a,planet.derived?'derived':'measured','Orbit size',v=>num(v,3)+' AU'),
   known(planet.temp,'derived','Equilibrium temperature',v=>Math.round(v).toLocaleString('en-US')+' K')
  ]
 }
 // film: the project; m: its provenance at the card's frame; at: {t, tall, years, stars, eye (parsecs from the Sun)}.
 function facts(film,m,at){
  const hypothesis=(m.hypothesis||[]).map(s=>fact('hypothesis','Not established',s));
  const out=(title,subtitle,rows)=>({title,subtitle,rows:[...rows,...hypothesis]});
  // A "Sky from here" frame (task 075) is described as that sky, not as its planet or system.
  const sky=typeof SkyFrom!=='undefined'?SkyFrom.cardFacts(film,at.t):null;
  if(sky)return out(sky.title,sky.subtitle,sky.rows);
  if(film.sol&&typeof SolSpace!=='undefined'&&SolSpace.valid(film.sol)){
   const view=SolSpace.facts(SolSpace.shot(film.sol,at.t,at.tall));
   const names={measured:'Body',derived:'Position',illustration:'Picture'};
   return out(view.title,'Our Solar System',view.rows.map(([kind,text])=>fact(kind,names[kind]||'Fact',text)))
  }
  if(film.documentary&&typeof Documentary!=='undefined'){
   const a=Documentary.scene(film.documentary,film.cycle);
   if(a){
    const rows=planetRows(a.planet).slice(0,4);
    rows.push(known(a.peak,'derived','Transit depth (model)',v=>num(100*v,3)+' %'));
    rows.push(distance(a.host.p));
    if(a.tess)rows.push(fact('measured','TESS flux','Sector '+a.tess.sector+', cycle '+a.tess.cycle+', '+a.tess.rows.length+' samples'));
    return out(film.documentary,'Planet of '+a.host.name,rows)
   }
  }
  if(film.route&&typeof Tours!=='undefined'){
   const i=Math.min(film.route.length-1,Math.floor(at.t*film.route.length)),name=film.route[i],model=Tours.system(name);
   if(model){
    const planet=Tours.featured(film,i),rows=[distance(Tours.host(name)?.p,name+' from the Sun'),
     fact('measured','Catalog planets',String(model.planets.length))];
    if(planet)rows.push(...planetRows(planet).slice(0,3).map(r=>({...r,name:planet.name+' · '+r.name})));
    if(film.route.length>1)rows.push(fact('measured','Film route',film.route.join(' → ')));
    return out(film.route.length>1?film.name:name,film.route.length>1?'Stop '+(i+1)+' of '+film.route.length+' · '+name:'Planetary system',rows)
   }
  }
  if(film.point){
   const p=film.point,hyg=p.ref?.catalog==='hyg';
   return out(p.name,'Star · '+(hyg?'HYG 4.1 catalog':'Gaia DR4'),[
    distance(p.p),known(p.temp,'measured','Temperature',v=>Math.round(v).toLocaleString('en-US')+' K'),unknown('Radius'),
    fact('illustration','Picture','Star colour and size; radius enlarged')])
  }
  const rows=[fact('measured','Stars in this view',at.stars.toLocaleString('en-US')+' catalog stars (a sample, not every star)'),
   known(at.eye*LY,'derived','Camera distance from the Sun',v=>num(v,3)+' light-years')];
  if(Math.abs(at.years)>1)rows.push(fact('derived','Time shown',(at.years>0?'+':'')+Math.round(at.years).toLocaleString('en-US')+' years from J2017.5, linear motion'));
  rows.push(fact('illustration','Picture','Star glow, size and colour mapping'));
  return out(film.name,'Stars around the Sun',rows)
 }

 // The Gaia Explorer mark, drawn from the header's SVG (ring, tilted orbit, four-point star, companion).
 function mark(c,x,y,size,color){
  const s=size/42;
  c.save();c.translate(x+size/2,y+size/2);c.scale(s,s);c.strokeStyle=color;c.fillStyle=color;
  c.lineWidth=1.6;c.beginPath();c.arc(0,0,14.5,0,Math.PI*2);c.stroke();
  c.save();c.rotate(-36*Math.PI/180);c.lineWidth=1.5;c.beginPath();
  for(let i=0;i<=96;i++){const a=i/96*Math.PI*2,px=21*Math.cos(a),py=6.4*Math.sin(a);if(i)c.lineTo(px,py);else c.moveTo(px,py)}
  c.stroke();c.restore();
  c.beginPath();c.moveTo(0,-8);c.quadraticCurveTo(1,-1,8,0);c.quadraticCurveTo(1,1,0,8);c.quadraticCurveTo(-1,1,-8,0);c.quadraticCurveTo(-1,-1,0,-8);c.fill();
  c.beginPath();c.arc(10,-11,2.7,0,Math.PI*2);c.fill();c.restore()
 }
 function wrap(c,text,room,px){
  const lines=[];let line='';
  for(const word of String(text).split(' ')){
   const next=line?line+' '+word:word;
   if(line&&(c.measureText(next)?.width??next.length*px*.55)>room){lines.push(line);line=word}else line=next
  }
  if(line)lines.push(line);return lines
 }
 // The part of a frame (fw × fh) to show in a picture (iw × ih): the picture's shape, centred on the film's subject
 // (`focus.y`, a fraction of the frame height) and no taller than `focus.span` of the frame.
 function crop(fw,fh,iw,ih,{y=.5,span=1}={}){
  let sh=Math.min(fh*span,fw*ih/iw),sw=sh*iw/ih;
  return [(fw-sw)/2,Math.max(0,Math.min(fh-sh,fh*y-sh/2)),sw,sh]
 }
 // Where the picture and the text go. Wide cards put them side by side; the others stack them.
 function layout(w,h){
  if(w>h)return {picture:[0,0,Math.round(w*.54),h],panel:[Math.round(w*.54),0,w-Math.round(w*.54),h]};
  const top=Math.round(h*(h/w>1.5?.46:h>w?.42:.44));
  return {picture:[0,0,w,top],panel:[0,top,w,h-top]}
 }
 // All text lines at one base size: [text, x, y, font, colour]. Words wrap; no string is shortened.
 function compose(c,panel,data,credits,u){
  const [px,py,pw,ph]=panel,pad=Math.round(u*1.6),x=px+pad,room=pw-2*pad,lines=[];
  let y=py+pad;
  const row=(text,size,color,bold,step=1.35,indent=0)=>{
   const font=(bold?'700 ':'')+size+'px Inter, sans-serif';c.font=font;
   for(const l of wrap(c,text,room-indent,size)){y+=size*step;lines.push([l,x+indent,y,font,color])}
  };
  row(data.title,Math.round(u*2),'#f9fbff',true,1.15);
  if(data.subtitle)row(data.subtitle,Math.round(u*1.05),'#bbd1e9',false,1.5);
  y+=u*.5;
  for(const r of data.rows){
   row(LABEL[r.kind].toUpperCase()+'  ·  '+r.name,Math.round(u*.72),TONE[r.kind],true,1.9);
   row(r.value,Math.round(u),'#eef5fd',false,1.32)
  }
  y+=u*.8;
  row('CREDITS',Math.round(u*.72),'#a2b6cc',true,1.6);
  for(const [name,detail] of credits){
   row(name,Math.round(u*.8),'#e4eef8',true,1.4);
   if(detail)row(detail,Math.round(u*.68),'#9fb4c9',false,1.4)
  }
  return {lines,bottom:y}
 }
 // frame: a canvas or image holding the film picture (w by h, the same as the card).
 // credits: [[name, detail], …]; caption names what the picture is.
 function render(c,w,h,{frame,data,credits,caption,focus}){
  const {picture,panel}=layout(w,h),[ix,iy,iw,ih]=picture;
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.shadowBlur=0;
  c.fillStyle='#070d18';c.fillRect(0,0,w,h);
  if(frame)c.drawImage(frame,...crop(w,h,iw,ih,focus),ix,iy,iw,ih);
  c.textBaseline='alphabetic';c.textAlign='left';
  const small=Math.max(14,Math.round(Math.min(w,h)*.016));
  c.font='600 '+small+'px Inter, sans-serif';
  const tagWidth=Math.min(iw-2*small,c.measureText(caption)?.width??caption.length*small*.55);
  c.fillStyle='rgba(2,6,16,.62)';c.fillRect(ix+small*.6,iy+small*.6,tagWidth+small,small*1.8);
  c.fillStyle='#c9b8ff';c.fillText(caption,ix+small*1.1,iy+small*1.85,iw-2*small);
  // Brand lockup sits at the bottom of the text panel.
  const [px,py,pw,ph]=panel,brand=Math.round(Math.min(w,h)*.052),foot=py+ph-brand-small;
  let u=Math.round(Math.min(w,h)*.028),fit=compose(c,panel,data,credits,u);
  while(u>9&&fit.bottom>foot-small*.5)fit=compose(c,panel,data,credits,--u);
  for(const [text,x,y,font,color] of fit.lines){c.font=font;c.fillStyle=color;c.fillText(text,x,y,pw-2*Math.round(u*1.6))}
  const bx=px+Math.round(u*1.6);
  mark(c,bx,foot,brand,'#95efda');
  const word=Math.round(brand*.52);
  c.font='700 '+word+'px Inter, sans-serif';c.fillStyle='#f3f6fb';
  const tx=bx+brand+Math.round(brand*.25),baseline=foot+Math.round(brand*.52);
  c.fillText('Gaia',tx,baseline);
  const gaia=c.measureText('Gaia ')?.width??word*2.5;
  c.font=word+'px Inter, sans-serif';c.fillStyle='#95efda';c.fillText('Explorer',tx+gaia,baseline);
  c.font=Math.round(word*.6)+'px Inter, sans-serif';c.fillStyle='#8da3ba';c.fillText('Cullen Studios',tx,foot+Math.round(brand*.92));
  c.restore();
  return {size:u,fits:fit.bottom<=foot,lines:fit.lines.map(l=>l[0])}
 }
 return {facts,render,layout,crop}
})();
