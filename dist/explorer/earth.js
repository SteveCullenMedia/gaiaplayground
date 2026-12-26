(()=>{
 const {observer,camera,compose,mul,inv,altaz,wrap,D,DAY}=Horizon;
 const O=observatory,c=O.c,el=k=>$('earth'+k),write=(k,v)=>put('earth'+k,String(v)),bind=(k,fn)=>el(k).onclick=fn;
 const places=[
  ['Columbus, OH',39.9612,-82.9988,'America/New_York'],
  ['Mesa, AZ',33.415,-111.832,'America/Phoenix'],['Prescott Valley, AZ',34.61,-112.32,'America/Phoenix'],
  ['Mauna Kea, HI',19.82,-155.47,'Pacific/Honolulu'],['Greenwich, UK',51.4779,0,'Europe/London'],
  ['Dublin, Ireland',53.35,-6.26,'Europe/Dublin'],['Reykjavík, Iceland',64.15,-21.94,'Atlantic/Reykjavik'],
  ['Atacama, Chile',-23.02,-67.75,'America/Santiago'],['Cape Town, South Africa',-33.92,18.42,'Africa/Johannesburg'],
  ['Sydney, Australia',-33.87,151.21,'Australia/Sydney'],['Tokyo, Japan',35.68,139.65,'Asia/Tokyo']
 ];
 const patterns=[
  [54061,53910,58001,59774,54061],[59774,62956,65378,67301],
  [746,3179,4427,6686,8886],[27989,25336,25930,24436,27366,26727,27989],[25930,26311,26727],
  [102098,100453,95947],[97165,100453,104732],[91262,91971,92420,93194,92791,91971],
  [60718,61084],[62434,59747],[11767,85822,82080,77055,79822,75097,72607,77055],
  [49669,50583,54879,57632,54872,50583,50335,48455,47908],
  [78820,80763,81266,82396,82514,82729,84143,86228,87073,86670,85927],
  [30324,32349,34444,35904],[33579,34444],[65474,61941,60129,57757],
  [91262,102098,97649,91262]
 ];
 // Apparent, topocentric coordinates at the modern observing time.
 const solar=['Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
 let pointing=null,external=null;
 // The background catalog and tracked position are independent. Rotate a
 // Gaia position in Galactic axes, never with the HYG equatorial transform.
 function externalLocation(s){
  const {p,v}=external.point,t=s.years+offset-17.5;
  return altaz(mul(s.local,p.map((x,i)=>x+t*v[i])))
 }
 O.pointGaia=r=>{
  if(!O.active||O.kind()!=='earth'||!StarLink.valid(r)||!r.point)return;
  clearPoint();track='';markSolar();selected=-1;pinned=true;el('Target').value=-1;
  external=r;fov=Math.min(75,fov);O.panel(false);O.invalidate();
  if(externalLocation(observer(date,lat,lon))[1]<0)note('Below this horizon. Change the time or location.')
 };
 function clearPoint(){
  external=null;pointing=null;$('hostTrip').hidden=$('tripLaunch').hidden=true;
  put('hostHorizon','Use Search to locate any cataloged host.');put('observeHost','Locate TRAPPIST-1')
 }
 function aim(h,at){
  const sky=observer(at,lat,lon),t=(sky.years-17.5)*1.022712e-6;
  const v=h.v?h.p.map((x,i)=>x+t*h.v[i]):h.p;
  return altaz(mul(sky.local,v))
 }
 function night(){
  if(!pointing)return;
  const at=date;
  let best=-1,next;
  for(let i=0;i<=288;i++){
   const ms=at+i*300000;
   if(ms>=Date.UTC(2100,0,1))break;
   const a=aim(pointing,ms)[1];
   if(a>best&&a>0&&altaz(observer(ms,lat,lon).sun)[1]<-12){best=a;next=ms}
  }
  if(next){paused();jumpTime(next);O.panel(false)}
  else note('No dark opportunity in the next day. Try a different date or latitude.')
 }
 O.aimHost=(h,seekNight=false)=>{
  if(!h)return;
  offset=0;setClockMode(true);track='';markSolar();pinned=false;selected=-1;
  el('Target').value=-1;pointing=h;
  put('observeHost','Clear '+hostName(h));$('hostTrip').hidden=$('tripLaunch').hidden=false;
  put('tripLaunch','Fly to '+hostName(h));O.panel(false);
  if(seekNight)night();O.invalidate()
 };
 $('observeHost').onclick=async()=>{
  if(pointing){clearPoint();O.invalidate();return}
  try{const h=hostData.length?hostData:await get('hosts7.json');O.aimHost(h.find(x=>x.name==='TRAPPIST-1'),true)}
  catch{note('Unable to open the host catalog.')}
 };
 $('hostNight').onclick=night;
 $('hostLaunch').onclick=$('tripLaunch').onclick=()=>{
  if(pointing)Explorer.go('space',null,{host:pointing.name,depart:true})
 };
 clearPoint();
 let track='',moon=true,planets=true,cache,cacheKey='',solarHits=[];
 O.bodies=solar;
 $('solarTarget').innerHTML='<option value="">Track a body…</option>'+solar.map(n=>'<option>'+n+'</option>').join('');
 function bodies(){
  const key=[Math.floor(date/1000),lat,lon].join();
  if(cacheKey===key)return cache;
  const at=new Date(date),site=new Astronomy.Observer(lat,lon,0);
  cache=solar.map(name=>{
   const e=Astronomy.Equator(name,at,site,true,true),h=Astronomy.Horizon(at,site,e.ra,e.dec);
   const x=h.azimuth*D,y=h.altitude*D,ill=Astronomy.Illumination(name,at);
   return {name,az:h.azimuth,alt:h.altitude,light:ill.phase_fraction,mag:ill.mag,
    vector:[Math.sin(x)*Math.cos(y),Math.cos(x)*Math.cos(y),Math.sin(y)]}
  });cacheKey=key;return cache
 }
 function markSolar(){
  on('solarBodies',planets);on('solarMoon',moon);$('solarTarget').value=track;O.invalidate()
 }
 O.solar=name=>{
  clearPoint();track=name;selected=-1;pinned=false;el('Target').value=-1;
  if(track){if(track==='Moon')moon=true;else planets=true;O.panel(false)}
  markSolar()
 };
 $('solarTarget').onchange=e=>O.solar(e.target.value);
 $('solarMoon').onclick=()=>{moon=!moon;if(!moon&&track==='Moon')track='';markSolar()};
 $('solarBodies').onclick=()=>{planets=!planets;if(!planets&&track!=='Moon')track='';markSolar()};
 markSolar();
 function drawSolar(project,cam,s,w,h,sunAlt){
  solarHits=[];
 
  for(const p of bodies()){
   const lunar=p.name==='Moon';
   if(p.alt<0||!(lunar?moon:planets))continue;
   if(!lunar&&track!==p.name&&p.mag>mag-(air?11*smooth((sunAlt+17)/17):0))continue;
   const v=mul(cam.rot,p.vector);if(v[2]<-.92)continue;
   const [x,y]=project(v);
   if(x< -90||x>w+90||y< -90||y>h+90)continue;
   const r=lunar?Math.max(10,cam.scale*.00228):clamp(3-p.mag*.38,1.6,6);
   solarHits.push({x,y,r,name:p.name});
   const tint=lunar?'#fff7e0':p.name==='Mars'?'#ff9669':p.name==='Neptune'||p.name==='Uranus'?'#92d5ff':'#ffe3ac';
   c.save();c.translate(x,y);c.shadowColor=tint;c.shadowBlur=lunar?8*p.light:10;
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=lunar?'#253044':tint;c.fill();
   if(lunar){
    // Rotate the terminator toward the Sun using its local projected tangent.
    const [u,vv]=project(mul(cam.rot,p.vector.map((n,i)=>n*.999+s.sun[i]*.001).map((n,_,a)=>n/Math.hypot(...a))));
    c.rotate(Math.atan2(vv-y,u-x));c.shadowBlur=0;
    c.beginPath();c.arc(0,0,r,-Math.PI/2,Math.PI/2);
    for(let k=0;k<=60;k++){const t=k*Math.PI/60;c.lineTo((1-2*p.light)*r*Math.sin(t),r*Math.cos(t))}
    c.fillStyle=tint;c.fill()
   }
   c.restore();
   if(labels||track===p.name){
    c.save();c.font='bold 13px Inter';c.textAlign='center';c.fillStyle=tint;c.shadowBlur=5;c.shadowColor='#01050b';c.fillText(p.name,x,y-r-9);c.restore()
   }
  }
 }
 const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 let lat,lon,place,zone,form,date=Date.now(),offset=0,span=100000,going=false,direction=1,rate=60,clock=true;
 let az=180,alt=34,fov=93,lines=true,labels=true,grid=false,air=true,ghost=false,mag=6.5;
 let catalog,gaia,data,map,selected=-1,hits=[],pinned=false,job=0,displayed=-1;
 const list=el('City');
 list.innerHTML=places.map((p,i)=>'<option value="'+i+'">'+p[0]+'</option>').join('')+'<option value="custom">Custom · UTC</option><option value="device" disabled>My location</option>';
 const two=n=>String(n).padStart(2,'0');
 function local(ms){
  const parts={};for(const {type,value} of form.formatToParts(ms))parts[type]=value;
  return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
 }
 function instant(s){
  const x=Date.parse(s.slice(0,16)+':00Z');
  if(!Number.isFinite(x))return date;
  let y=x;
  for(let i=0;i<3;i++)y+=x-Date.parse(local(y)+':00Z');
  return y
 }
 function locationAt(value){
  list.value=value;
  if(value==='device'||value==='custom'){
   lat=clamp(+el('Lat').value,-90,90);lon=clamp(+el('Lon').value,-180,180);
   zone=value==='device'?localZone:'UTC';place=value==='device'?'My location':'Custom horizon'
  }else [place,lat,lon,zone]=places[+value];
  form=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  el('Lat').value=lat;el('Lon').value=lon;displayed=-1;
  write('Zone',zone.replaceAll('_',' ')+' · Longitude east positive');O.invalidate()
 }
 function jumpTime(ms){
  if(!Number.isFinite(ms)||ms<Date.UTC(1900,0,1)||ms>=Date.UTC(2100,0,1)){el('When').value=local(date);note('Choose a date from 1900 through 2099.');return}
  date=ms;displayed=-1;O.invalidate()
 }
 function setClockMode(day){
  clock=day;el('Mode').selectedIndex=day?0:1;
  const choices=clock?[[1,'Real time'],[60,'1 min/s'],[600,'10 min/s'],[3600,'1 hour/s'],[86400,'1 day/s'],[604800,'7 days/s']]:
    [[1,'1 yr/s'],[10,'10 yr/s'],[100,'100 yr/s'],[1000,'1k yr/s'],[10000,'10k yr/s'],[100000,'100k yr/s']];
  rate=clock?600:Math.max(1,span/10);
  el('Speed').innerHTML=choices.map(([n,t])=>'<option value="'+n+'">'+t+'</option>').join('');el('Speed').value=rate;
  const slider=el('Seek');slider.min=clock?0:-span;slider.max=clock?1439:span;
  slider.step=clock?1:Math.max(1,span/10000);
  paused();displayed=-1;O.invalidate()
 }
 function paused(){going=false;el('Play').innerHTML=icon('play')}
 function play(){going=!going;el('Play').innerHTML=icon(going?'pause':'play');O.invalidate()}
 function reset(){clearPoint();track='';markSolar();az=lat<0?0:180;alt=34;fov=93;selected=-1;pinned=false;el('Target').value=-1;O.invalidate()}
 function currentState(){
  const s=observer(date,lat,lon);
  return {s,years:s.years+offset-(data===gaia?17.5:0),axes:data===gaia?s.local:s.eq}
 }
 function star(i,t){
  const a=data.points,j=i*9;
  return [a[j]+a[j+3]*t,a[j+1]+a[j+4]*t,a[j+2]+a[j+5]*t]
 }
 function target(i){clearPoint();track='';markSolar();
  selected=i;pinned=i>=0;
  if(pinned){
   const {years,axes}=currentState(),[a,b]=altaz(mul(axes,star(i,years)));
   if(b<0){
    pinned=true;
    note('Below this horizon. Change the time to see it rise.')
   }else{az=a;alt=b;fov=Math.min(75,fov)}
  }
  O.panel(false);O.invalidate()
 }
 function updateTime(dt){
  if(going){
   if(clock){
    date+=dt*direction*rate*1000;
    if(date<Date.UTC(1900,0,1)||date>=Date.UTC(2100,0,1)){paused();date=clamp(date,Date.UTC(1900,0,1),Date.UTC(2100,0,1)-60000)}
   }else{
    offset=clamp(offset+dt*direction*rate,-span,span);
    if(offset===direction*span)paused()
   }
  }
  const minute=Math.floor(date/60000);
  if(minute!==displayed){
   const s=local(date);displayed=minute;el('When').value=s;
   if(clock){
    el('Seek').value=+s.slice(11,13)*60+(+s.slice(14));write('Read',s.slice(11));fill(el('Seek'))
   }
  }
  if(!clock){el('Seek').value=offset;fill(el('Seek'));write('Read',yearLabel())}
 }
 const yearLabel=()=> (offset>0?'+':'')+Math.round(offset).toLocaleString('en-US')+' yr';
 async function brightData(){
  if(catalog)return catalog;
  const [a,b,meta]=await Promise.all([get('hyg-0.bin'),get('hyg-1.bin'),get('hyg.json')]);
  const raw=new Uint8Array(a.byteLength+b.byteLength);raw.set(new Uint8Array(a));raw.set(new Uint8Array(b),a.byteLength);
  const points=new Float32Array(raw.buffer),ids=new Uint32Array(raw.buffer),byHip=new Map();
  for(let i=0;i<points.length/9;i++)byHip.set(ids[i*9+8],i);
  const paths=patterns.map(row=>row.map(id=>byHip.get(id)));
  el('Target').innerHTML='<option value="-1">Choose a star…</option>';
  for(const [i,name] of Object.entries(meta.names).sort((a,b)=>a[1].localeCompare(b[1]))){
   const item=document.createElement('option');item.value=i;item.textContent=name;el('Target').append(item)
  }
  catalog={points,paths,names:meta.names,id:i=>meta.names[i]||(ids[i*9+8]?'HIP '+ids[i*9+8]:'HYG star')};
  return catalog
 }
 async function gaiaData(){
  if(gaia)return gaia;
  const page=pages[0]||makePage(await unpackLocal(await get(tiers[0].parts[0].path),150000,0),150000,0);
  const {v,s,ids}=page,points=new Float32Array(150000*9),titles={};
  for(let i=0;i<150000;i++){
   const k=i*7,j=k*2,l=i*9;
   for(let a=0;a<3;a++){points[l+a]=v[k+a];points[l+3+a]=s[j+6+a]*s[j+13]*1.022712e-8}
   points[l+6]=s[j+10]*.001;points[l+7]=s[j+11]*.00065;
   if(names[i])titles[i]=names[i]
  }
  // The initial 150K page can belong to Earth alone. Preserve its exact
  // identifier and unrounded motion for Sky, Space and Studio handoffs.
  function ref(i){
   if(!Number.isInteger(i)||i<0||i>=150000)return null;
   const k=i*7,j=i*14,z=s[j+13]*.01;
   const point={id:ids[i].toString(),p:[v[k],v[k+1],v[k+2]],
    v:[s[j+6],s[j+7],s[j+8]].map(q=>q*z*1.022712e-6),
    mag:s[j+10]*.001,bp:s[j+11]*.001,rv:s[j+9]*z,temp:s[j+12]&65535};
   return {catalog:'gaia',key:i,point}
  }
  gaia={points,names:titles,paths:[],ref,id:i=>titles[i]||'Gaia '+ids[i]};return gaia
 }
 async function launch(localGaia=false){
  const token=++job,view=O.begin();
  paused();
  try{
   const next=await (localGaia?gaiaData():brightData());
   if(!view()||token!==job||cinema?.active||record)return;
   clearPoint();data=next;selected=-1;pinned=false;mag=localGaia?13:6.5;
   el('Target').value=-1;el('Catalog').selectedIndex=Number(localGaia);el('Mag').max=localGaia?17:7.5;el('Mag').value=mag;fill(el('Mag'));
   el('Lines').disabled=localGaia;el('Find').hidden=localGaia;
   write('Limit',mag.toFixed(1)+(localGaia?' G':' V'));
   scene.credit=localGaia?'ESA/Gaia/DPAC · 150K local sample · Gaia Explorer':'HYG 4.1 · David Nash · CC BY-SA 4.0 · Gaia/DPAC · S. Moreira & A. Moitinho / GAVS · CC BY-SA 3.0 IGO';
   if(!O.active)O.open(scene);else O.invalidate();
   if(!map)loadMap()
  }catch(e){console.warn(e);el('Catalog').selectedIndex=Number(data===gaia);note('Could not load sky data. Try again.')}
 }
 async function loadMap(){
  try{
   const img=await loadImg('low.jpg'),b=document.createElement('canvas');b.width=900;b.height=450;
   const g=b.getContext('2d');g.drawImage(img,0,0,900,450);map=g.getImageData(0,0,900,450).data;O.invalidate()
  }catch{}
 }
 function relocate(value){
  locationAt(value);
  if(selected>=0||external)pinned=true;
  else if(!pointing&&!track)reset()
 }
 list.onchange=e=>relocate(e.target.value);
 el('Lat').onchange=el('Lon').onchange=()=>relocate('custom');
 bind('Here',()=>{
  if(!navigator.geolocation)return note('Use coordinates to set your position.');
  navigator.geolocation.getCurrentPosition(p=>{
   el('Lat').value=p.coords.latitude.toFixed(4);el('Lon').value=p.coords.longitude.toFixed(4);relocate('device')
  },()=>note('Location unavailable. Enter coordinates or choose a city.'),{timeout:10000})
 });
 el('When').onchange=e=>{paused();jumpTime(instant(e.target.value))};
 bind('Now',()=>{
  paused();offset=0;setClockMode(true);jumpTime(Date.now());
  if(typeof ArSky!=='undefined'&&ArSky.active){arDate=date;ArSky.resume()}
 });
 bind('Night',()=>{paused();jumpTime(instant(local(date).slice(0,10)+'T22:00'))});
 el('Catalog').onchange=e=>launch(e.target.selectedIndex===1);
 el('Mag').oninput=e=>{mag=+e.target.value;write('Limit',mag.toFixed(1)+(data===gaia?' G':' V'));O.invalidate()};
 el('Target').onchange=e=>target(+e.target.value);
 for(const [k,initial,set] of [['Day',air,v=>air=v],['Lines',lines,v=>lines=v],['Labels',labels,v=>labels=v],['Grid',grid,v=>grid=v],['Ghost',ghost,v=>ghost=v]]){
  let val=initial;on('earth'+k,val);
  bind(k,()=>{val=!val;on('earth'+k,val);set(val);O.invalidate()})
 }
 el('Range').onchange=e=>{span=+e.target.value;offset=clamp(offset,-span,span);setClockMode(false)};
 bind('Zero',()=>{offset=0;paused();O.invalidate()});
 el('Mode').onchange=e=>setClockMode(e.target.selectedIndex===0);
 el('Speed').onchange=e=>rate=+e.target.value;
 bind('Play',play);bind('Direction',()=>{direction*=-1;write('Direction',direction===1?'→':'←')});
 el('Seek').oninput=e=>{
  paused();const n=+e.target.value;
  if(clock)jumpTime(instant(local(date).slice(0,10)+'T'+two(Math.floor(n/60))+':'+two(n%60)));
  else{offset=n;O.invalidate()}
 };
 const sky=document.createElement('canvas'),bg=sky.getContext('2d');
 let frameBuffer,skyStamp='';
 // Inverse stereographic projection. Sample the Gaia starlight texture in
 // Galactic coordinates. The gradient responds to solar elevation and angle.
 function skyField(w,h,cam,s,sunAlt){
  const held=typeof ArSky!=='undefined'&&ArSky.active;
  const key=[w,h,held?cam.rot.map(x=>Math.round(x*300)):[az,alt],fov,lat,lon,Math.floor(date/30000),air,!!map,offset===0].join();
  if(key===skyStamp)return;skyStamp=key;
  const step=going||pinned||held?5:3,W=Math.ceil(w/step),H=Math.ceil(h/step);
  if(W!==sky.width||H!==sky.height||!frameBuffer){sky.width=W;sky.height=H;frameBuffer=bg.createImageData(W,H)}
  const a=frameBuffer.data,m=inv(compose(cam.rot,s.local)),v=mul(cam.rot,s.sun);
  const day=air?smooth((sunAlt+9)/20):0,dusk=air?(1-smooth((Math.abs(sunAlt+2))/13)):0;
  const [U0,U1,U2]=[cam.rot[2],cam.rot[5],cam.rot[8]],stars=map&&offset===0&&day<.9;
  for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k+=4){
   const dx=((i+.5)/W-.5)*w/cam.scale,dy=(.5-(j+.5)/H)*h/cam.scale;
   const f=2/(1+dx*dx+dy*dy),x=dx*f,y=dy*f,z=f-1;
   const height=U0*x+U1*y+U2*z;
   const sun=Math.max(0,x*v[0]+y*v[1]+z*v[2]);
   if(height<0){
    const terrain=Math.exp(height*13);
    a[k]=3+day*26+terrain*5;a[k+1]=7+day*38+terrain*6;a[k+2]=13+day*34+terrain*7;a[k+3]=255;continue
   }
   const low=Math.exp(-height*5),scat=day*(.65+.35*sun*sun),warm=dusk*(.1+.9*sun*sun)*low;
   const halo=day*Math.pow(sun,80)+warm*.4;
   let r=3+11*low+(25+144*low)*scat+warm*175+halo*120;
   let g=7+14*low+(108+100*low)*scat+warm*72+halo*112;
   let b=19+24*low+(189+29*low)*scat+warm*23+halo*75;
   if(stars){
    const lon=Math.atan2(m[3]*x+m[4]*y+m[5]*z,m[0]*x+m[1]*y+m[2]*z);
    const lat=Math.asin(clamp(m[6]*x+m[7]*y+m[8]*z,-1,1));
    const idx=4*(clamp(Math.floor(225-450*lat/Math.PI),0,449)*900+clamp(Math.floor(450-450*lon/Math.PI),0,899));
    const brightness=.52*(1-low*.7)*(1-day);
    r+=map[idx]*brightness;g+=map[idx+1]*brightness;b+=map[idx+2]*brightness
   }
   a[k]=r;a[k+1]=g;a[k+2]=b;a[k+3]=255
  }
  bg.putImageData(frameBuffer,0,0)
 }
 const unit=(a,b)=>[Math.sin(a*D)*Math.cos(b*D),Math.cos(a*D)*Math.cos(b*D),Math.sin(b*D)];
 function draw(w,h,dt){
  // Point at the sky (ar-sky.js, task 069): the device supplies the camera, and the clock stays live.
  const ar=typeof ArSky!=='undefined'?ArSky.view():null;
  if(ar&&ArSky.live){
   if(date!==arDate||going||offset)ArSky.hold();else date=arDate=Date.now()
  }
  updateTime(dt);
  const {s,axes,years}=currentState(),sunAlt=altaz(s.sun)[1];
  let info='',marker;
  const body=bodies().find(p=>p.name===track),luna=bodies()[0];
  let goal=body&&{name:body.name,az:body.az,alt:body.alt};
  if(body){
   az=body.az;alt=Math.max(0,body.alt);
   info=body.name+' · '+body.alt.toFixed(1)+'° alt · '+body.az.toFixed(1)+'° az'+(body.alt<0?' · Below horizon':'')
  }
  put('solarInfo',(info?info+' · ':'')+'Moon '+Math.round(100*luna.light)+'% lit · '+luna.alt.toFixed(1)+'° alt. '+(offset?'Solar System stays at the observing date.':'Disks enlarged.'))
  if(selected>=0||external){
   const [a,b]=external?externalLocation(s):altaz(mul(axes,star(selected,years)));
   if(pinned){az=a;alt=clamp(b,0,90)}
   const title=external?'Gaia '+external.point.id:data.id(selected);
   info=title+' · '+b.toFixed(1)+'° alt · '+a.toFixed(1)+'° az'+(b<0?' · Below horizon':'');
   if(b>=0)marker={a,b,title};
   goal={name:title,az:a,alt:b}
  }
  if(pointing&&offset)clearPoint();
  if(pointing){
   const [a,b]=aim(pointing,date);az=a;alt=Math.max(0,b);goal={name:hostName(pointing),az:a,alt:b};
   info=hostName(pointing)+' · '+b.toFixed(1)+'° alt · '+a.toFixed(1)+'° az'+(b<0?' · Below horizon':' · Position marker');
   put('hostHorizon',info+'. Visibility depends on magnitude. '+(pointing.v?'Motion corrected.':'Catalog position.'))
  }
  if(ar){az=ar.az;alt=ar.alt}
  const cam=camera(az,alt,w,h,fov);if(ar)cam.rot=ar.rot;
  const mat=compose(cam.rot,axes),scale=cam.scale;
  skyField(w,h,cam,s,sunAlt);
  c.save();c.drawImage(sky,0,0,w,h);
  const W=w*.5,H=h*.5;
  function project([x,y,z]){
   const k=scale/Math.max(.001,1+z);
   return [W+k*x,H-k*y]
  }
  const hor=(a,b)=>project(mul(cam.rot,unit(a,b)));
  function caption(t,x,y,color='#dce8fd',size=12,align='center'){
   c.save();c.font='500 '+size+'px Inter, sans-serif';c.fillStyle=color;c.textAlign=align;
   c.shadowColor='#000';c.shadowBlur=4;c.fillText(t,x,y);c.restore()
  }
  function path(n,get){
   c.beginPath();let prev;
   for(let i=0;i<=n;i++){
    const p=get(i);
    if(prev&&Math.abs(p[0]-prev[0])+Math.abs(p[1]-prev[1])<w)c.lineTo(...p);else c.moveTo(...p);
    prev=p
   }
   c.stroke()
  }
  if(grid){
   c.lineWidth=.8;c.strokeStyle='#97dee349';
   for(let b=15;b<=75;b+=15){
    path(180,i=>hor(i*2,b));const p=hor(az,b);caption(b+'°',p[0],p[1]-5,'#baf3e5')
   }
   for(let a=0;a<360;a+=30)path(45,i=>hor(a,i*2))
  }
  c.lineWidth=1;c.strokeStyle='#a5edea80';path(360,i=>hor(i,0));
  for(const [i,label] of ['N','NE','E','SE','S','SW','W','NW'].entries()){
   const [x,y]=hor(i*45,0);caption(label,x,y+19,'#b0fff1',14)
  }
  if(sunAlt>-.25){
   const [x,y]=project(mul(cam.rot,s.sun)),r=Math.max(3,scale*.00234);
   const glow=c.createRadialGradient(x,y,0,x,y,r*15);
   glow.addColorStop(0,'#fffceb');glow.addColorStop(.13,'#fff1c4aa');glow.addColorStop(1,'#ffdb9000');
   c.fillStyle=glow;c.fillRect(x-r*15,y-r*15,r*30,r*30);c.fillStyle='#fffde3';c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
   caption('Sun',x,y-r-12,'#ffefbb')
  }
  const a=data.points,labelsHere=[],patternPoints=new Map();
  const cutoff=mag-(air?12*smooth((sunAlt+17)/17):0);
  const up1=axes[6],up2=axes[7],up3=axes[8];
  let visible=0;hits=[];
  function stars(t,original){
   c.globalCompositeOperation='lighter';
   for(let i=0,j=0;j<a.length;i++,j+=9){
    if(original&&a[j+6]>(data===gaia?8:3.8))continue;
    const x=a[j]+a[j+3]*t,y=a[j+1]+a[j+4]*t,z=a[j+2]+a[j+5]*t;
    const height=up1*x+up2*y+up3*z;if(height<0)continue;
    const r2=x*x+y*y+z*z,len=Math.sqrt(r2);
    const depth=mat[6]*x+mat[7]*y+mat[8]*z;
    if(depth<-.92*len||len<1e-8)continue;
    const ratio=scale/(len+depth),X=W+(mat[0]*x+mat[1]*y+mat[2]*z)*ratio,Y=H-(mat[3]*x+mat[4]*y+mat[5]*z)*ratio;
    if(X< -10||X>w+10||Y< -10||Y>h+10)continue;
    const absoluteShift=2.5*Math.log10(r2/(a[j]*a[j]+a[j+1]*a[j+1]+a[j+2]*a[j+2]));
    const m=a[j+6]+absoluteShift+(air?.18*(1/Math.max(.07,height/len)-1):0);
    if(original){
     c.strokeStyle='#ffd49b90';c.lineWidth=1;c.beginPath();c.arc(X,Y,4,0,2*Math.PI);c.stroke();continue
    }
    if(m>cutoff)continue;
    visible++;
    const strength=clamp((cutoff-m)*.18+.13,.09,1),color=a[j+7];
    const r=clamp(.9+Math.pow(Math.max(0,cutoff-m),1.5)*.5,1.2,17);
    c.globalAlpha=strength;
    if(r<2.5){c.fillStyle=color>1.1?'#ffd0ac':'#cee3ff';c.fillRect(X,Y,1,1)}
    else c.drawImage(dots[color<.3?9:color>1.1?11:10],X-r,Y-r,r*2,r*2);
    if(lines&&data===catalog&&i<3000)patternPoints.set(i,[X,Y]);
    if(i===selected){if(marker)marker.lit=true}
    else if(labels&&data.names[i]&&m<(data===catalog?3.6:10))labelsHere.push({i,x:X,y:Y,m});
    hits.push({i,x:X,y:Y,m})
   }
   c.globalCompositeOperation='source-over';c.globalAlpha=1
  }
  if(ghost&&offset)stars(years-offset,true);
  stars(years,false);
  if(lines){
   c.lineWidth=1;c.strokeStyle='#7cceefa6';
   for(const row of data.paths)for(let i=1;i<row.length;i++){
    const a=patternPoints.get(row[i-1]),b=patternPoints.get(row[i]);
    if(a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<Math.min(w,h)*.7){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
   }
  }
  // Draw the selected position even in daylight or beyond the magnitude
  // cutoff. A hollow reticle is a direction, not a detection or a star count.
  const used=[];
  if(marker){
   const [x,y]=hor(marker.a,marker.b);
   if(!marker.lit)info+=' · Position only';
   if(x>=0&&x<w&&y>=0&&y<h){
    c.save();c.strokeStyle='#8df2e3';c.lineWidth=1.7;c.shadowColor='#06111e';c.shadowBlur=5;
    c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.stroke();c.restore();
    const label=marker.title+(marker.lit?'':' · position');
    const tx=clamp(x,Math.min(w*.5,4*label.length),Math.max(w*.5,w-4*label.length)),ty=y<104?y+33:y-22;
    caption(label,tx,ty,'#b2ffed',13);used.push([tx,ty])
   }
  }
  for(const p of labelsHere.sort((a,b)=>a.m-b.m)){
   const title=data.id(p.i),tx=clamp(p.x+9,4,w-title.length*7-12),ty=p.y-8;
   if(ty<88||ty>h-53||used.some(([x,y])=>Math.abs(tx-x)<97&&Math.abs(ty-y)<21))continue;
   caption(title,tx,ty,'#d0e1f8',13,'left');used.push([tx,ty]);if(used.length>12)break
  }
  drawSolar(project,cam,s,w,h,sunAlt);
  if(pointing&&goal.alt>=0){
   const [x,y]=ar?hor(goal.az,goal.alt):[W,H];
   // Behind the view the projection folds back onto the screen: draw nothing there.
   if(!ar||mul(cam.rot,unit(goal.az,goal.alt))[2]>-.9){
    c.strokeStyle='#ffd184';c.lineWidth=1.5;c.shadowColor='#000';c.shadowBlur=5;
    c.beginPath();c.arc(x,y,14,0,2*Math.PI);c.stroke();
    caption(hostName(pointing),x,y-24,'#ffe6b6',15)
   }
  }
  c.restore();
  if(ar&&goal){ArSky.overlay(c,w,h,cam.rot,{name:goal.name,v:unit(goal.az,goal.alt)})}
  const state=sunAlt>0?'Daylight':sunAlt>-18?'Twilight':'Night';
  put('obName',place);put('obMeta',local(date).replace('T','  ')+' · '+state+(offset?'\n'+yearLabel()+' · Linear star motion':''));
  put('obScale',(info?info+'\n':'')+Math.round(wrap(az))+'° az  ·  '+Math.round(alt)+'° alt  ·  '+visible.toLocaleString('en-US')+' stars  ·  '+(data===gaia?'Gaia G':'HYG V'))
 }
 const pointingDevice=()=>typeof ArSky!=='undefined'&&ArSky.active;
 const scene={title:'View from Earth',panel:'earthPane',foot:'earthTime',draw,play,running:()=>going,
  reset:()=>{if(pointingDevice()){fov=AR_FOV;ArSky.recenter()}else reset()},
  dispose:()=>{if(pointingDevice())ArSky.stop();job++;paused()},zoom:q=>{fov=clamp(fov/q,4,155)},
  drag:(x,y,w,h)=>{if(pointingDevice())return ArSky.nudge(-x*fov/Math.min(w,h));if(pointing)clearPoint();if(track){track='';markSolar()}pinned=false;az=wrap(az-x*fov/Math.min(w,h));alt=clamp(alt+y*fov/Math.min(w,h),0,90)},
  tap:(x,y)=>{
   const planet=solarHits.find(p=>Math.hypot(x-p.x,y-p.y)<p.r+10);
   if(planet){O.solar(planet.name);return}
   clearPoint();track='';markSolar();
   let best=18,found=-1;
   for(const p of hits){const d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;found=p.i}}
   selected=found;pinned=false;
   if(data===catalog)el('Target').value=data.names[found]?found:-1
  }};
 O.point=async (i,local=false)=>{
  if(!data||data!==(local?gaia:catalog))await launch(local);
  if(O.active&&data&&data===(local?gaia:catalog)){
   el('Target').value=data.names[i]?i:-1;target(i)
  }
 };
 // Point at the sky (ar-sky.js). Entering shows the sky now; leaving puts the chosen time and zoom back.
 const AR_FOV=70;let arDate=0,before=null;
 O.earthAr={
  site:()=>({lat,lon,place,city:list.value,az}),
  scale:(w,h)=>camera(0,0,w,h,fov).scale,
  enter(){
   before={date,offset,clock,rate,fov};offset=0;setClockMode(true);pinned=false;fov=AR_FOV;
   date=arDate=Date.now();displayed=-1;O.panel(false);O.invalidate()
  },
  leave(){
   if(!before)return;
   const was=before;before=null;
   setClockMode(was.clock);({date,offset,rate,fov}=was);el('Speed').value=rate;
   alt=clamp(alt,0,90);displayed=-1;O.invalidate()
  }
 };
 O.earthGaiaRef=()=>data&&data===gaia?gaia.ref(selected):null;
 O.earthState=()=>({kind:'earth',target:external,pointing:pointing?.name,city:list.value,lat,lon,date,offset,span,clock,rate,direction,az,alt:clamp(alt,0,90),fov,lines,labels,grid,air,ghost,mag,localGaia:data===gaia,selected,pinned,track,moon,planets});
 O.earth=async a=>{
  await launch(a?!!a.localGaia:!!data&&data===gaia);
  if(!a||!O.active||O.kind()!=='earth')return;
  if(typeof ArSky!=='undefined')ArSky.stop();
  el('Lat').value=a.lat;el('Lon').value=a.lon;locationAt(a.city);
  if(a.pointing){
   const hosts=hostData.length?hostData:await get('hosts7.json');
   O.aimHost(hosts.find(h=>h.name===a.pointing))
  }
  span=a.span;el('Range').value=span;setClockMode(a.clock);
  for(const [id,v] of [['Lines',a.lines],['Labels',a.labels],['Grid',a.grid],['Day',a.air],['Ghost',a.ghost]]){
   if(el(id).classList.contains('active')!==v)el(id).onclick()
  }
  ({date,offset,az,alt,fov,direction,rate,track,moon,planets,selected,pinned}=a);
  if(a.target?.catalog==='gaia'&&a.target.point&&StarLink.valid(a.target)&&selected===-1&&!track&&!pointing)external=a.target;
  el('Speed').value=rate;el('Mag').value=a.mag;el('Mag').oninput({target:el('Mag')});fill(el('Mag'));
  el('Target').value=data.names[selected]?selected:-1;
  write('Direction',direction===1?'→':'←');markSolar();displayed=-1;O.invalidate()
 };
 locationAt('0');jumpTime(instant(local(date).slice(0,10)+'T22:00'));setClockMode(true);
 $('toEarth').onclick=()=>launch(!!data&&data===gaia);
 // navigation.js loads after this file, so the link is read once the whole page has loaded.
 const open=()=>{const route=ExplorerURL.launch;if(route.kind==='earth')ExplorerURL.hold(Promise.resolve(launch(route.gaia)))};
 if(typeof ExplorerURL!=='undefined')open();else document.addEventListener('DOMContentLoaded',open,{once:true})
})();
