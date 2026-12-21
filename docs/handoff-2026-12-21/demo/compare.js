(()=>{
 const find=id=>document.getElementById(id),pick=find('target'),play=find('toggle'),seek=find('time');
 const surfaces=Array.from(document.querySelectorAll('canvas'));
 let t=0,rotation=-.36,tilt=.88,running=false,last=0,frame=0,drag;
 for(const star of targets)pick.add(new Option(star.name,star.name));
 function paint(){
  const star=targets[pick.selectedIndex];
  surfaces.forEach((canvas,i)=>{
   const c=canvas.getContext('2d');c.clearRect(0,0,600,580);
   (i?Tours:Previous).sun(c,star,300,300,183,t,{rotation,tilt})
  });
  find('out').textContent=t.toFixed(2)+' s';seek.value=t
 }
 function tick(now){
  if(!running)return;
  t=(t+Math.min(.12,(now-last)/1000))%120;last=now;
  paint();frame=requestAnimationFrame(tick)
 }
 function run(on){
  cancelAnimationFrame(frame);running=on;play.textContent=on?'Pause':'Play';
  if(on){last=performance.now();frame=requestAnimationFrame(tick)}
 }
 function reset(){
  run(false);t=0;rotation=-.36;tilt=.88;
  const s=targets[pick.selectedIndex];
  find('name').textContent=s.name==='kap And'?'κ Andromedae':s.name;
  find('meta').textContent=s.temp.toLocaleString('en-US')+' K   ·   '+(Tours.hotSurface(s)?
   'Hot-star brightness waves'+(s.name==='kap And'?' with illustrative gravity darkening.':'.'):
   'Comparison target without the new brightness waves.');
  paint()
 }
 for(const canvas of surfaces){
  canvas.onpointerdown=e=>{if(!drag){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}};
  canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   rotation+=(e.clientX-drag.x)*.007;tilt=clamp(tilt-(e.clientY-drag.y)*.007,-1.55,1.55);
   drag.x=e.clientX;drag.y=e.clientY;paint()
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null}
 }
 play.onclick=()=>run(!running);find('reset').onclick=pick.onchange=reset;
 seek.oninput=()=>{run(false);t=+seek.value;paint()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)run(false)});
 reset()
})();
