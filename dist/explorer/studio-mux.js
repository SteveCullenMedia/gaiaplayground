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

// A small GIF89a writer for short loops (task 071). No dependency. One palette for the whole loop (median cut over a
// 15-bit histogram), a fixed 4×4 ordered dither and unchanged pixels left transparent, so the same frames always give
// the same bytes. Delays are in hundredths of a second.
const StudioGif=(()=>{
 const CLEAR=255;   // palette index kept for "same as the previous frame"
 const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v-7.5)*.9);
 const key=(r,g,b)=>(r>>3)<<10|(g>>3)<<5|b>>3;
 function palette(frames){
  const count=new Uint32Array(32768);
  for(const rgba of frames)for(let i=0;i<rgba.length;i+=4)count[key(rgba[i],rgba[i+1],rgba[i+2])]++;
  const cells=[];
  for(let k=0;k<32768;k++)if(count[k])cells.push([k>>10,k>>5&31,k&31,count[k]]);
  function box(list){
   let axis=0,range=-1,total=0;
   for(const c of list)total+=c[3];
   for(let a=0;a<3;a++){
    let lo=31,hi=0;for(const c of list){if(c[a]<lo)lo=c[a];if(c[a]>hi)hi=c[a]}
    if(hi-lo>range){range=hi-lo;axis=a}
   }
   return {list,axis,range,total}
  }
  const boxes=[box(cells)];
  while(boxes.length<CLEAR){
   let best=-1,score=0;
   boxes.forEach((b,i)=>{const s=b.list.length>1?b.range*Math.sqrt(b.total):0;if(s>score){score=s;best=i}});
   if(best<0)break;
   const {list,axis,total}=boxes[best];
   list.sort((a,b)=>a[axis]-b[axis]||(a[0]<<10|a[1]<<5|a[2])-(b[0]<<10|b[1]<<5|b[2]));
   let half=0,cut=1;
   for(;cut<list.length-1;cut++){half+=list[cut-1][3];if(half>=total/2)break}
   boxes.splice(best,1,box(list.slice(0,cut)),box(list.slice(cut)))
  }
  const colors=new Uint8Array(768);
  boxes.forEach((b,i)=>{
   const sum=[0,0,0];for(const c of b.list)for(let a=0;a<3;a++)sum[a]+=(c[a]*8+4)*c[3];
   for(let a=0;a<3;a++)colors[i*3+a]=Math.round(sum[a]/b.total)
  });
  return {colors,used:boxes.length}
 }
 function indexer({colors,used}){
  const near=new Int16Array(32768).fill(-1);
  return (r,g,b)=>{
   const k=key(r,g,b);
   if(near[k]<0){
    let best=0,d=Infinity;
    for(let i=0;i<used;i++){
     const x=colors[i*3]-r,y=colors[i*3+1]-g,z=colors[i*3+2]-b,e=2*x*x+4*y*y+3*z*z;
     if(e<d){d=e;best=i}
    }
    near[k]=best
   }
   return near[k]
  }
 }
 // Variable-width LZW with 8-bit symbols, written in sub-blocks of at most 255 bytes.
 function lzw(pixels,out){
  const table=new Map();
  let size=9,next=258,bits=0,value=0,block=[];
  const byte=b=>{block.push(b);if(block.length===255){out.push(255,...block);block=[]}};
  const emit=code=>{value|=code<<bits;bits+=size;while(bits>=8){byte(value&255);value>>>=8;bits-=8}};
  out.push(8);emit(256);
  let prefix=pixels[0];
  for(let i=1;i<pixels.length;i++){
   const p=pixels[i],k=prefix*256+p,code=table.get(k);
   if(code!==undefined){prefix=code;continue}
   emit(prefix);
   if(next<4096){table.set(k,next);if(next++===1<<size&&size<12)size++}
   else{emit(256);table.clear();next=258;size=9}
   prefix=p
  }
  emit(prefix);emit(257);
  if(bits)byte(value&255);
  if(block.length)out.push(block.length,...block);
  out.push(0)
 }
 // frames: RGBA byte arrays, all width × height. Loops forever.
 async function encode({width,height,frames,delay},check=()=>{},update=()=>{}){
  if(!frames.length||frames.some(f=>f.length!==width*height*4))throw Error('GIF frames must match the loop size.');
  const table=palette(frames),index=indexer(table);
  const short=n=>[n&255,n>>8&255],str=s=>Array.from(s,c=>c.charCodeAt(0));
  const parts=[Uint8Array.from([...str('GIF89a'),...short(width),...short(height),0xf7,0,0,...table.colors,
   0x21,0xff,11,...str('NETSCAPE2.0'),3,1,0,0,0])];
  let previous=null;
  for(let n=0;n<frames.length;n++){
   check();
   const rgba=frames[n],full=new Uint8Array(width*height);
   for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i++){
    const d=BAYER[(y&3)*4+(x&3)];
    full[i]=index(Math.max(0,Math.min(255,Math.round(rgba[i*4]+d))),Math.max(0,Math.min(255,Math.round(rgba[i*4+1]+d))),
     Math.max(0,Math.min(255,Math.round(rgba[i*4+2]+d))))
   }
   const delta=previous?full.map((v,i)=>v===previous[i]?CLEAR:v):full;
   previous=full;
   const out=[0x21,0xf9,4,n?0x05:0x04,...short(delay),n?CLEAR:0,0,0x2c,0,0,0,0,...short(width),...short(height),0];
   lzw(delta,out);
   parts.push(Uint8Array.from(out));
   update(n+1,frames.length);
   await new Promise(resolve=>setTimeout(resolve,0))
  }
  parts.push(Uint8Array.of(0x3b));
  return new Blob(parts,{type:'image/gif'})
 }
 return {encode,palette}
})();
