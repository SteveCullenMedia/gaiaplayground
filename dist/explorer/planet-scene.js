// A lightweight, optically enlarged inset at a catalog host. No AU-scale
// geometry is mixed into the parsec-scale overview or Gaia buffers.
const PlanetScene=(()=>{
 const panel=$('arrival'),button=$('tripVisit'),canvas=$('arrivalView');
 let current=null,dismissed=null,token=0,subject=null;
 function preview(model,p){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,224,144);
  c.strokeStyle='#84defc61';c.lineWidth=1.5;c.beginPath();c.ellipse(21,73,105,38,-.15,0,2*Math.PI);c.stroke();
  Tours.sun(c,model.star,18,73,34,.5);
  PlanetPhysics.trace(c,p,125,55,25,-.17,1.25,.53,1,.28);
  Tours.world(c,p,125,55,25,.53,.28,-.17)
 }
 function arrival(host){
  if(!host)dismissed=null;
  if(host===current)return;
  current=host;subject=null;
  const ticket=++token;
  panel.hidden=button.hidden=!host||dismissed===host;
  if(panel.hidden)return;
  canvas.hidden=true;$('arrivalFilm').hidden=true;
  put('arrivalName','Zoom into '+hostName(host));put('arrivalFact',host.planets.length+' known planet'+(host.planets.length===1?'':'s'));
  Tours.ready().then(()=>{
   if(ticket!==token||panel.hidden)return;
   const m=Tours.system(host.name),p=m&&PlanetPhysics.focus(m);if(!p)return;
   preview(m,p);subject=p.name;
   canvas.hidden=false;$('arrivalFilm').hidden=false;
   put('arrivalFact',p.name+' · '+PlanetPhysics.profile(p).title)
  }).catch(()=>{})
 }
 $('arrivalHide').onclick=()=>{dismissed=current;panel.hidden=true};
 $('arrivalFilm').onclick=()=>{if(current)Desk.movie(current.name,subject,'flyby')};
 function portrait(host,figure,cap){
  Tours.ready().then(()=>{
   if(!figure.isConnected)return;
   const m=Tours.system(host.name),p=m&&PlanetPhysics.focus(m);
   if(!p)return;
   const image=document.createElement('canvas');image.width=420;image.height=205;
   const c=image.getContext('2d');
   c.strokeStyle='#86ceef57';c.lineWidth=1.5;c.beginPath();c.ellipse(98,114,183,65,-.17,0,Math.PI*2);c.stroke();
   Tours.sun(c,m.star,98,114,59,.4);
   PlanetPhysics.trace(c,p,278,83,39,-.17,1.4,.45,1,.28);
   Tours.world(c,p,278,83,39,.45,.28,-.17);
   image.setAttribute('aria-label','Illustration of '+host.name+' and '+p.name);
   cap.textContent=p.name+' · '+PlanetPhysics.profile(p).title+' · Illustration';
   figure.replaceChildren(image,cap)
  }).catch(()=>{})
 }
 return {arrival,portrait}
})();
