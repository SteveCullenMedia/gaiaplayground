// Flight tracks use fractions of a cut. Positions and distances are in parsecs,
// unwrapped yaw, pitch, bank and short-axis FOV in degrees, time in Julian years.
const Cinema=(()=>{
 const channels=['yaw','pitch','distance','x','y','z','fov','bank','year'];
 function key(t,yaw,pitch,distance,fov,bank=0,year=0,[x,y,z]=[0,0,0]){
  return {t,yaw,pitch,distance,x,y,z,fov,bank,year}
 }
 function sample(keys,time){
  const n=keys.length-1;
  if(time<=keys[0].t)return {...keys[0]};
  if(time>=keys[n].t)return {...keys[n]};
  let i=0;while(keys[i+1].t<time)i++;
  const dt=keys[i+1].t-keys[i].t,u=(time-keys[i].t)/dt;
  const out={t:time};
  // Hermite interpolation with limited slopes avoids bouncing past a target.
  for(const k of channels){
   const val=j=>k==='distance'?Math.log(keys[j][k]):keys[j][k];
   const slope=j=>(val(j+1)-val(j))/(keys[j+1].t-keys[j].t);
   function tangent(j){
    if(!j||j===n)return 0;
    const a=slope(j-1),b=slope(j);
    return a*b>0?2*a*b/(a+b):0
   }
   const v=val(i)+(val(i+1)-val(i))*u*u*(3-2*u)+dt*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1));
   out[k]=k==='distance'?Math.exp(v):v
  }
  return out
 }
 function films(radius,planet){
  const k=key,R=radius/3.26156;
  return [
   ['Our Cosmic Neighborhood','A flight out from the Sun','Sun','The solar neighborhood',0,[
    k(0,-76,7,4,62,-6),k(.22,-44,12,16,57,0),k(.54,27,22,R*.73,49,5),k(.82,96,42,R*2.35,53,0),k(1,135,31,R*2.68,49,-3)]],
   ['Worlds Beyond','A rendezvous with TRAPPIST-1','orbit','Stars with confirmed planets',0,[
    k(0,-77,22,115,48,6),k(.26,-29,11,53,54,0),k(.63,34,-8,14,60,-5,0,planet),k(.85,98,14,5,52,2,0,planet),k(1,139,20,3,45,0,0,planet)]],
   ['The Moving Universe','A million years of stellar motion','wave','Linear motion relative to the Sun',0,[
    k(0,-30,13,58,48,0,-500000),k(.5,3,17,48,54,3,0),k(1,36,21,58,48,0,500000)]],
   ['Redshift / Blueshift','An orbit in radial velocity','wave','Radial velocity relative to the Sun',2,[
    k(0,-72,38,R*2.6,54,-9),k(.32,0,18,R*1.62,56,0),k(.6,82,-3,R*.39,65,9),k(.82,141,12,R*.96,56,4),k(1,193,25,R*2.4,57,0)]],
   ['The Pale Blue Perspective','From interstellar space to the Sun','focus','Approaching the Solar System',0,[
    k(0,163,-23,R*2.5,56,4),k(.32,196,-9,R*.84,60,0),k(.67,218,9,12,61,-8),k(.87,233,16,2,51,-3),k(1,242,18,.35,42,0)]]
  ].map(([name,info,symbol,caption,color,keys],id)=>({id,name,info,symbol,caption,color,keys,hosts:id===1,trails:id===2,light:id===1?.68:1,size:1}))
 }
 // One silent AVC track, one contiguous chunk. Keep compressed samples as
 // separate Blob parts to avoid copying the entire film on memory-limited devices.
 const bytes=(...values)=>Uint8Array.of(...values),zeros=n=>new Uint8Array(n);
 const int=n=>bytes(n>>>24,n>>>16,n>>>8,n),short=n=>bytes(n>>>8,n);
 const str=s=>bytes(...Array.from(s,c=>c.charCodeAt(0)));
 const join=(...parts)=>{
  const data=zeros(parts.reduce((n,p)=>n+p.length,0));
  let off=0;for(const p of parts){data.set(p,off);off+=p.length}return data
 };
 const box=(type,...parts)=>join(int(parts.reduce((n,p)=>n+p.length,8)),str(type),...parts);
 const full=(type,flags,...parts)=>box(type,int(flags),...parts);
 function mp4({width,height,fps},config,packets){
  const n=packets.length;
  if(!config?.length||!n||!packets[0].key)throw Error('Missing AVC video configuration');
  const indices=packets.map(p=>Math.round(p.time*fps/1e6));
  if(new Set(indices).size!==n||indices.some(i=>i<0||i>=n))throw Error('Unexpected frame timestamps');
  const ftyp=box('ftyp',str('isom'),int(512),str('isomiso2avc1mp41'));
  const unit=int(65536),matrix=join(unit,zeros(12),unit,zeros(12),int(1<<30));
  const times=join(zeros(8),int(fps),int(n));
  const mvhd=full('mvhd',0,times,unit,short(256),zeros(10),matrix,zeros(24),int(2));
  const tkhd=full('tkhd',7,zeros(8),int(1),int(0),int(n),zeros(16),matrix,int(width*65536),int(height*65536));
  const mdhd=full('mdhd',0,times,short(0x55c4),short(0));
  const hdlr=full('hdlr',0,int(0),str('vide'),zeros(12),str('Gaia Studio'),bytes(0));
  const dinf=box('dinf',full('dref',0,int(1),full('url ',1)));
  const avc1=box('avc1',zeros(6),short(1),zeros(16),short(width),short(height),int(72<<16),int(72<<16),int(0),short(1),zeros(32),short(24),short(65535),box('avcC',config));
  const sync=packets.flatMap((p,i)=>p.key?[int(i+1)]:[]);
  const ctts=indices.every((v,i)=>v===i)?zeros(0):full('ctts',1<<24,int(n),...indices.map((v,i)=>join(int(1),int(v-i))));
  const stbl=box('stbl',full('stsd',0,int(1),avc1),full('stts',0,int(1),int(n),int(1)),ctts,
   full('stss',0,int(sync.length),...sync),full('stsc',0,int(1),int(1),int(n),int(1)),
   full('stsz',0,int(0),int(n),...packets.map(p=>int(p.data.length))),full('stco',0,int(1),int(ftyp.length+8)));
  const minf=box('minf',full('vmhd',1,zeros(8)),dinf,stbl);
  const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)));
  return new Blob([ftyp,int(packets.reduce((a,p)=>a+p.data.length,8)),str('mdat'),...packets.map(p=>p.data),moov],{type:'video/mp4'})
 }
 const breathe=()=>new Promise(resolve=>setTimeout(resolve,0));
 async function encode(cfg,canvas,paint,check,update){
  const packets=[],n=cfg.fps*cfg.seconds;
  let config,error;
  const codec=new VideoEncoder({
   output(chunk,meta){
    if(meta?.decoderConfig?.description)config=new Uint8Array(meta.decoderConfig.description);
    const data=zeros(chunk.byteLength);chunk.copyTo(data);
    packets.push({data,time:chunk.timestamp,key:chunk.type==='key'})
   },error(e){error=e}
  });
  const verify=()=>{check();if(error)throw error};
  try{
   codec.configure(cfg.encoder);
   for(let i=0;i<n;i++){
    verify();
    // Wait for queue space instead of draining the hardware pipeline with flush(); the short timer
    // keeps Cancel and encoder errors responsive if a dequeue event is missed.
    while(codec.encodeQueueSize>4){
     if('ondequeue' in codec)await new Promise(r=>{const done=()=>{clearTimeout(t);codec.removeEventListener('dequeue',done);r()},t=setTimeout(done,100);codec.addEventListener('dequeue',done)});
     else await codec.flush();
     verify()
    }
    paint(i/(n-1));
    const at=j=>Math.round(j*1e6/cfg.fps);
    const frame=new VideoFrame(canvas,{timestamp:at(i),duration:at(i+1)-at(i)});
    try{codec.encode(frame,{keyFrame:i%(cfg.fps*2)===0})}finally{frame.close()}
    update(i+1,n);
    await breathe()
   }
   await codec.flush();verify();
   if(packets.length!==n)throw Error('The encoder dropped frames');
   return mp4(cfg,config,packets)
  }finally{if(codec.state!=='closed')codec.close()}
 }
 return {films,sample,key,channels,encode,mp4}
})();
