// Compare only normalized broadband brightness with a geometric transit.
// Atmospheric evidence has its own sources and never changes these samples.
const Signals=(()=>{
 const el=(tag,s)=>{const a=document.createElement(tag);if(s!=null)a.textContent=s;return a};
 const packs=new Map();
 function load(part){
  if(!packs.has(part))packs.set(part,fetch('/explorer/research/windows-'+part+'.json')
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .catch(e=>{packs.delete(part);throw e}));
  return packs.get(part)
 }
 function chart(box,title){
  const figure=el('figure'),canvas=el('canvas'),caption=el('figcaption',title);
  canvas.width=880;canvas.height=316;canvas.setAttribute('role','img');
  const prompt=el('output');
  const slider=el('input');slider.type='range';slider.min='0';slider.step='1';
  slider.setAttribute('aria-label',title);
  figure.append(caption,canvas,slider,prompt);box.append(figure);
  // The slider and the canvas both snap to a real sample, including near gaps.
  function plot(line,dots,xLabel,unit,read){
   const rows=dots||line,x0=rows[0][0],x1=rows.at(-1)[0];
   const ys=[...line,...(dots||[])].map(v=>v[1]),lo=Math.min(...ys),hi=Math.max(...ys);
   const X=v=>132+728*(v-x0)/(x1-x0),Y=v=>236-200*(v-lo)/(hi-lo||1);
   const c=canvas.getContext('2d');
   const nearest=v=>rows.reduce((i,a,j)=>Math.abs(a[0]-v)<Math.abs(rows[i][0]-v)?j:i,0);
   function paint(){
    const i=nearest(x0+(x1-x0)*Number(slider.value)/10000),[x,y]=rows[i];
    c.clearRect(0,0,880,316);c.font='24px Inter, sans-serif';c.lineWidth=1.6;
    c.textAlign='right';c.fillStyle='#c6dbef';
    for(const v of [hi,(hi+lo)/2,lo]){
     c.fillText((unit==='%'?v.toFixed(2):Number(v.toPrecision(3)))+unit,119,Y(v)+8);
     c.fillStyle='#a2cff333';c.fillRect(132,Y(v),728,1.5);c.fillStyle='#c6dbef'
    }
    c.textAlign='center';c.fillText(xLabel,496,290);
    c.textAlign='left';c.fillText(Math.round(x0),132,290);
    c.textAlign='right';c.fillText('+'+Math.round(x1),860,290);
    c.strokeStyle='#69efd6';c.lineWidth=4;c.beginPath();
    line.forEach(([a,b],i)=>i?c.lineTo(X(a),Y(b)):c.moveTo(X(a),Y(b)));c.stroke();
    c.fillStyle='#b0ccff';
    if(dots)for(const [a,b] of dots){c.beginPath();c.arc(X(a),Y(b),3.6,0,7);c.fill()}
    c.fillStyle='#ffdb85';c.fillRect(X(x)-1,12,2,240);
    c.beginPath();c.arc(X(x),Y(y),8,0,7);c.fill();
    prompt.textContent=read(x,y);slider.setAttribute('aria-valuetext',prompt.textContent)
   }
   // Use a linear time axis even when the samples are uneven.
   slider.max='10000';slider.value=String(Math.round(-10000*x0/(x1-x0)));
   slider.oninput=paint;
   slider.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const now=nearest(x0+(x1-x0)*Number(slider.value)/10000);
    const next=rows[now+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)];
    if(next)slider.value=String(Math.round(10000*(next[0]-x0)/(x1-x0)));
    paint()
   };
   function scrub(e){
    const b=canvas.getBoundingClientRect();
    slider.value=String(Math.round(10000*((e.clientX-b.left)*880/b.width-132)/728));paint()
   }
   canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);scrub(e)};
   canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))scrub(e)};
   canvas.setAttribute('aria-label',title+'. '+xLabel+'. Use the slider to read values.');paint()
  }
  return {figure,plot}
 }
 function swing(p){
  // Eccentric anomaly samples resolve the narrow peak. Horizontal positions
  // are elapsed time from Kepler's equation, not equally spaced orbit angles.
  return Array.from({length:721},(_,i)=>{
   const E=(i-360)*Math.PI/360,e=p.ecc;
   return [(E-e*Math.sin(E))*p.period*12/Math.PI,((1+e)/(1-e*Math.cos(E)))**2]
  })
 }
 function heating(box,p){
  const data=swing(p),near=chart(box,'Starlight over one orbit · model');
  near.plot(data,null,'Hours from closest approach','×',(x,y)=>x.toFixed(1)+' h  ·  '+Number(y.toPrecision(4))+'× the starlight at the farthest point');
  near.figure.append(el('p','Doubling the distance cuts the incoming light to a quarter. The glow follows the light immediately in this illustration. A real atmosphere takes time to heat and cool.'))
 }
 async function transit(box,name,info,geometry,cycle,open){
  const status=el('p','Loading TESS measurements…');box.append(status);
  try{
   // Wait for the per-star limb-darkening grid; without it the model keeps
   // the assumed linear law and says so below.
   const [pack]=await Promise.all([load(info.part),Photometry.load('/explorer/limb-darkening.json')]);
   const visits=pack[name],g=geometry();
   if(!box.isConnected)return;
   const visit=visits.find(v=>v.cycle===cycle)||visits[0],rows=visit.rows;
   if(rows.length<2||!rows.every(r=>r.every(Number.isFinite)))throw Error();
   const model=x=>100*(1-Photometry.forceModel(g,x/1440,false));
   const line=Array.from({length:301},(_,i)=>{
    const x=rows[0][0]+(rows.at(-1)[0]-rows[0][0])*i/300;
    return [x,model(x)]
   });
   const {figure,plot}=chart(box,'TESS · Sector '+info.sector+' · Cycle '+visit.cycle);
   plot(line,rows,'Minutes from predicted mid-transit','%',(x,y)=>x.toFixed(1)+' min   ·   TESS '+y.toFixed(3)+'%   ·   Model '+model(x).toFixed(3)+'%');
   const go=el('button','Analyze this visit in Research');
   go.onclick=()=>open(visit.cycle);
   figure.append(el('p','Blue dots show normalized stellar brightness. The green line models a planet crossing the star. This broadband dip alone cannot identify gases or dust.'),
    el('p','Model: limb darkening '+g.ld.label+(g.ld.linear?'':' (doi:10.1051/0004-6361/201629705)')+'. Transit geometry: '+Object.values(g.set.src).join(', ')+' (NASA Exoplanet Archive).'),go);
   status.remove()
  }catch{status.textContent='TESS measurements unavailable. Try reconnecting or updating the offline pack.'}
 }
 function show(section,planet,system,info,cycle,open){
  const name=planet.name,story=typeof Evidence!=='undefined'&&Evidence[name];
  const box=el('article');box.className='signal';
  if(story){
   box.append(el('h3',story.title));
   for(const [label,copy] of [['Observation',story.observation],['Interpretation',story.interpretation],['In the illustration',story.art]]){
    const line=el('p');line.append(el('b',label+'  '),document.createTextNode(copy));box.append(line)
   }
   const source=el('a',story.credit+' ↗');source.href=story.source;source.target='_blank';source.rel='noopener noreferrer';box.append(source)
  }else if(typeof PlanetPhysics!=='undefined'&&PlanetPhysics.profile(planet).mode==='possible'){
   box.append(el('h3','Could this world be losing gas?'),el('p','The plume is hypothetical. Explorer uses the orbit, size, irradiation and temperature, plus mass when reliable, to choose this effect. Those quantities alone cannot establish atmospheric escape.'))
  }
  if(planet.ecc>=.25&&planet.period>0&&planet.a>0)heating(box,planet);
  if(info?.cycles?.length){
   const geometry=()=>Photometry.configure(Sight.geometry(system.star,planet)),g=geometry();
   if(g.valid&&g.through&&g.unit)transit(box,name,info,geometry,cycle,open)
  }
  if(box.children.length)section.append(box)
 }
 return {show,swing}
})();
