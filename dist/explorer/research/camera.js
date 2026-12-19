'use strict';
// Virtual camera. Each exposure is a primary FITS image that goes through the normal reader.
// Field is an illustrative subframe; three isolated stars are placed for aperture training.
const VirtualScope=(()=>{
 const L=typeof Lab==='undefined'?require('./science.js'):Lab;
 const w=240,h=176,marks=[[119,87],[49,51],[178,119]];
 function session(e,s,cadence,conditions,run=1){
  const step=Math.max(cadence*60,s.sec+2),span=e.half+s.pad+Math.min(60,Math.ceil(e.err));
  const count=Math.min(900,Math.floor((span*120-s.sec)/step)+1);
  let hash=(e.n+131*run)>>>0;for(const c of e.p.name)hash=(hash*31+c.charCodeAt(0))>>>0;
  const rng=start=>{let state=start>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296}};
  const field=rng(hash),background=[];
  for(let i=0;i<85;i++){
   const x=field()*w,y=field()*h;
   if(marks.every(([a,b])=>Math.hypot(x-a,y-b)>21))background.push([x,y,300+field()**4*28000])
  }
  function exposure(index){
   if(index<0||index>=count)throw Error('End of session');
   const random=rng(hash+Math.imul(index+7,2246822519)),gauss=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());
   const t=-span+(s.sec/2+index*step)/60,mid=e.mid+60000*t;
   const dx=.22*gauss()+1.2*Math.sin(index*.074),dy=.18*gauss()+1.5*Math.sin(index*.047);
   const seeing=(conditions==='haze'?1.98:1.46)+.06*gauss();
   const amp=conditions==='clear'?1:1-.16*Math.exp(-(((t+e.half+s.pad*.48)/7)**2));
   const sky=conditions==='haze'?1400:360;
   const pixels=new Float32Array(w*h),scatter=L.cap(L.scatter(e.p,s)/100,.001,.18);
   function star(x,y,flux){
    const z=flux*amp/(2*Math.PI*seeing**2);
    x+=dx;y+=dy;
    for(let j=Math.max(0,Math.floor(y-9));j<Math.min(h,y+9);j++)
    for(let i=Math.max(0,Math.floor(x-9));i<Math.min(w,x+9);i++)
     pixels[j*w+i]+=z*Math.exp(-((x-i)**2+(y-j)**2)/(2*seeing**2))
   }
   for(const a of background)star(...a);
   const f=L.cap(2e5*(s.ap/50)**2*(s.sec/20)*10**(-.4*(e.p.mag-10)),26000,580000);
   star(...marks[0],f*(1+scatter*gauss())*L.curve(t,e.half,e.p.depth)/100);
   star(...marks[1],380000*(1+.003*gauss()));star(...marks[2],260000*(1+.004*gauss()));
   const cards={SIMPLE:true,BITPIX:16,NAXIS:2,NAXIS1:w,NAXIS2:h,BZERO:32768,BSCALE:1,SIMULATE:true,OBJECT:e.p.name,INSTRUME:'GAIA VIRTUAL',TELESCOP:s.scope,'DATE-OBS':new Date(mid-500*s.sec).toISOString().slice(0,-1),TIMESYS:'UTC',EXPTIME:s.sec,APERTURE:s.ap,FRAMEID:index+1};
   const header=Object.entries(cards).map(([k,v])=>(k.padEnd(8)+'= '+(typeof v==='string'?"'"+v.replace(/[^ -~]|'/g,' ')+"'":String(v===true?'T':v).padStart(20))).padEnd(80)).join('')+'END';
   const bytes=new Uint8Array(2880*Math.ceil(1+w*h*2/2880));
   bytes.set(new TextEncoder().encode(header.padEnd(2880)));
   const view=new DataView(bytes.buffer);
   for(let i=0;i<pixels.length;i++){
    const v=pixels[i]+sky;
    view.setInt16(2880+i*2,Math.round(L.cap(v+gauss()*Math.sqrt(v+36),0,65535))-32768)
   }
   return bytes.buffer
  }
  return {count,step,marks,exposure}
 }
 // Store FITS files without changing the data or loading a third party archive writer.
 const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
 function archive(camera,count){
  const chunks=[],dir=[];let off=0,len=0;
  const header=(n,fields)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);for(const [i,x,b] of fields)b?v.setUint32(i,x,true):v.setUint16(i,x,true);return a};
  for(let i=0;i<count;i++){
   const bytes=new Uint8Array(camera.exposure(i)),name=new TextEncoder().encode('SIM-'+String(i+1).padStart(4,'0')+'.fits');
   let crc=0xffffffff;for(const x of bytes)crc=(crc>>>8)^table[(crc^x)&255];crc=(crc^0xffffffff)>>>0;
   const f=[[4,20],[12,33],[14,crc,1],[18,bytes.length,1],[22,bytes.length,1],[26,name.length]];
   chunks.push(header(30,[[0,0x04034b50,1],...f]),name,bytes);
   dir.push(header(46,[[0,0x02014b50,1],[4,20],...f.map(([k,v,b])=>[k+2,v,b]),[42,off,1]]),name);
   off+=30+name.length+bytes.length;len+=46+name.length
  }
  return new Blob([...chunks,...dir,header(22,[[0,0x06054b50,1],[8,count],[10,count],[12,len,1],[16,off,1]])],{type:'application/zip'})
 }
 return {session,archive}
})();
if(typeof module!=='undefined')module.exports=VirtualScope;
