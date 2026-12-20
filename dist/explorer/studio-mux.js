// Studio's fixed-frame AVC writer produces one video chunk in one mdat.
// Split it at whole seconds, interleave AAC access units, and move the
// index ahead of the media. Blob slices keep the video out of the JS heap.
const StudioMux=(()=>{
 const rate=48000,frame=1024;
 const config={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:1,bitrate:96000,aac:{format:'aac'}};
 async function canEncode(){
  if(typeof AudioEncoder==='undefined'||typeof AudioData==='undefined')return false;
  try{return !!(await AudioEncoder.isConfigSupported(config)).supported}catch{return false}
 }
 async function encode(pcm,check){
  let failure,description,delay=0;
  const packets=[];
  const encoder=new AudioEncoder({
   output(chunk,meta){
    const config=meta?.decoderConfig;
    if(config?.description)description=new Uint8Array(config.description);
    // A negative first PTS signals priming. Keep it for decoding and use
    // the track edit list to present the first wanted sample at movie zero.
    if(!packets.length)delay=Math.max(0,Math.round(-chunk.timestamp*rate/1e6));
    const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);packets.push(data)
   },
   error(e){failure=e}
  });
  const verify=()=>{check();if(failure)throw failure};
  try{
   encoder.configure(config);
   for(let start=0;start<pcm.length;start+=frame){
    verify();
    // Flushing between batches can restart AAC encoder delay. Wait for
    // queue space instead and let the UI process cancel requests.
    if(encoder.encodeQueueSize>32||!(start%(128*frame))){
     const limit=Date.now()+15000;
     do{
      await new Promise(resolve=>setTimeout(resolve,0));verify();
      if(Date.now()>limit)throw Error('Audio encoding stalled.')
     }while(encoder.encodeQueueSize>32)
    }
    let data=pcm.subarray(start,start+frame);
    if(data.length<frame){const pad=new Float32Array(frame);pad.set(data);data=pad}
    const block=new AudioData({format:'f32-planar',sampleRate:rate,numberOfChannels:1,
     numberOfFrames:frame,timestamp:Math.round(start*1e6/rate),data});
    try{encoder.encode(block)}finally{block.close()}
   }
   await encoder.flush();verify()
  }finally{if(encoder.state!=='closed')encoder.close()}
  // AAC-LC, 48 kHz, mono, 1024 samples per raw access unit.
  const asc=description?.length?description:Uint8Array.of(0x11,0x88);
  if(asc[0]!==0x11||(asc[1]&0xfc)!==0x88||packets.length*frame<pcm.length+delay||
     packets.some(p=>!p.length||p[0]===255&&(p[1]&0xf0)===0xf0))
   throw Error('Incomplete or incompatible AAC audio.');
  packets.length=Math.ceil((pcm.length+delay)/frame);
  return {packets,asc,delay}
 }
 const bytes=(...v)=>Uint8Array.of(...v),zeros=n=>new Uint8Array(n),str=s=>bytes(...Array.from(s,c=>c.charCodeAt(0)));
 const int=n=>bytes(n>>>24,n>>>16,n>>>8,n),short=n=>bytes(n>>>8,n);
 function join(...parts){
  const out=zeros(parts.reduce((n,p)=>n+p.length,0));let i=0;
  for(const p of parts){out.set(p,i);i+=p.length}
  return out
 }
 const box=(id,...body)=>{const p=join(...body);return join(int(8+p.length),str(id),p)};
 const full=(id,flags,...body)=>box(id,int(flags),...body);
 function descriptor(tag,...data){
  const content=join(...data),len=[content.length&127];
  for(let n=content.length>>>7;n;n>>>=7)len.unshift((n&127)|128);
  return join(bytes(tag,...len),content)
 }
 function chunks(offsets,counts){
  const changes=[];
  counts.forEach((count,i)=>{if(!i||count!==counts[i-1])changes.push(int(i+1),int(count),int(1))});
  return {
   stsc:full('stsc',0,int(changes.length/3),...changes),
   stco:full('stco',0,int(offsets.length),...offsets.map(int))
  }
 }
 function sound({packets,asc,delay},offsets,counts,ticks){
  const sizes=packets.map(p=>p.length),bits=Math.ceil(sizes.reduce((a,b)=>a+b,0)*8*rate/(frame*packets.length));
  const dsi=descriptor(5,asc);
  const decoder=descriptor(4,bytes(0x40,0x15,0,0x20,0),int(Math.max(bits,config.bitrate)),int(bits),dsi);
  const esds=full('esds',0,descriptor(3,short(2),bytes(0),decoder,descriptor(6,bytes(2))));
  const mp4a=box('mp4a',zeros(6),short(1),zeros(8),short(1),short(16),zeros(4),int(rate*65536),esds);
  const {stsc,stco}=chunks(offsets,counts);
  const stbl=box('stbl',full('stsd',0,int(1),mp4a),full('stts',0,int(1),int(sizes.length),int(frame)),stsc,
   full('stsz',0,int(0),int(sizes.length),...sizes.map(int)),stco);
  const dinf=box('dinf',full('dref',0,int(1),full('url ',1)));
  const minf=box('minf',full('smhd',0,int(0)),dinf,stbl);
  const hdlr=full('hdlr',0,int(0),str('soun'),zeros(12),str('Gaia audio'),bytes(0));
  const mdhd=full('mdhd',0,zeros(8),int(rate),int(sizes.length*frame),short(0x55c4),short(0));
  const unit=int(65536),matrix=join(unit,zeros(12),unit,zeros(12),int(1<<30));
  const tkhd=full('tkhd',7,zeros(8),int(2),int(0),int(ticks),zeros(12),short(256),short(0),matrix,zeros(8));
  const edit=box('edts',full('elst',0,int(1),int(ticks),int(delay),short(1),short(0)));
  return box('trak',tkhd,edit,box('mdia',mdhd,hdlr,minf))
 }
 // Only accepts Cinema.mp4 output. Preserve the complete AVC sample
 // description, keyframes and any composition offsets for reordered frames.
 const read=(a,i)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(i);
 const type=(a,i)=>String.fromCharCode(...a.subarray(i+4,i+8));
 function expect(ok){if(!ok)throw Error('Expected a fixed-frame Gaia Studio MP4.')}
 function children(parent){
  const result={};
  for(let i=8;i<parent.length;){
   const n=read(parent,i),name=type(parent,i);
   expect(n>=8&&n<=parent.length-i&&!result[name]);
   result[name]=parent.subarray(i,i+n);i+=n
  }
  return result
 }
 async function add(blob,pcm,check=()=>{}){
  check();
  if(!(pcm instanceof Float32Array)||!pcm.length)throw Error('A mono audio mix is required.');
  if(!await canEncode())throw Error('AAC encoding is unavailable in this browser.');
  const bytesAt=async(a,b)=>new Uint8Array(await blob.slice(a,b).arrayBuffer());
  const first=await bytesAt(0,64),ftyp=read(first,0),start=ftyp+8;
  expect(type(first,0)==='ftyp'&&start<=first.length&&type(first,ftyp)==='mdat');
  const end=ftyp+read(first,ftyp);
  expect(end>start&&end+8<blob.size&&blob.size-end<4e6);
  const src=await bytesAt(end,blob.size);
  expect(type(src,0)==='moov'&&read(src,0)===src.length);
  const {mvhd,trak}=children(src),video=children(trak),mdia=children(video.mdia),minf=children(mdia.minf),stbl=children(minf.stbl);
  const fps=read(mvhd,20),ticks=read(mvhd,24),seconds=ticks/fps;
  expect(seconds>0&&seconds<=60&&Number.isInteger(seconds)&&[24,30].includes(fps)&&
    read(stbl.stsz,12)===0&&read(stbl.stsz,16)===ticks&&read(stbl.stco,12)===1&&read(stbl.stco,16)===start);
  if(pcm.length!==seconds*rate)throw Error('The soundtrack must match the exact film duration.');
  check();const audio=await encode(pcm,check);check();
  const parts=[],videoStarts=[],audioStarts=[],counts=[];
  let cursor=start,offset=0,j=0;
  for(let s=0;s<seconds;s++){
   const from=cursor;
   for(let i=0;i<fps;i++)cursor+=read(stbl.stsz,20+4*(s*fps+i));
   videoStarts.push(offset);parts.push(blob.slice(from,cursor));offset+=cursor-from;
   const until=Math.ceil(((s+1)*rate+audio.delay)/frame);
   audioStarts.push(offset);counts.push(until-j);
   for(;j<until;j++){const p=audio.packets[j];parts.push(p);offset+=p.length}
  }
  expect(cursor===end&&offset+start+4e6<2**32);
  mvhd.set(int(3),mvhd.length-4);
  function index(base){
   const absolute=n=>n+base;
   const table=box('stbl',...Object.values({...stbl,...chunks(videoStarts.map(absolute),videoStarts.map(()=>fps))}));
   const media=box('minf',...Object.values({...minf,stbl:table}));
   const track=box('mdia',...Object.values({...mdia,minf:media}));
   return box('moov',mvhd,box('trak',...Object.values({...video,mdia:track})),sound(audio,audioStarts.map(absolute),counts,ticks))
  }
  const moov=index(start+index(0).length);
  return new Blob([blob.slice(0,ftyp),moov,int(offset+8),str('mdat'),...parts],{type:'video/mp4'})
 }
 return {canEncode,add}
})();
