'use strict';
// Virtual camera. Each exposure is a primary FITS image that goes through the normal reader.
// Gaia offsets use west and south. FITS images use x right, y up.
const VirtualScope=(()=>{
 const L=typeof Lab==='undefined'?require('./science.js'):Lab;
 const w=240,h=176;
 function session(e,s,cadence,conditions,run=1,config={}){
  // Legacy training runs omitted the optional field size. Use the selected preset.
  if(s.width==null&&s.height==null&&!config.stars?.length){
   if(s.scope==='Seestar S50')s={...s,width:.73,height:1.29};
   if(s.scope==='Seestar S30')s={...s,width:1.22,height:2.16}
  }
  if(![s.width,s.height,s.ap,s.sec,cadence].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(e.mid))throw Error('Invalid exposure, field, cadence or time.');
  for(const [key,min,max] of [['seeing',.9,3],['tracking',0,4],['sky',0,5000],['moon',0,5000],['rotation',-45,45],['readNoise',0,100],['overhead',0,300],['extinction',0,.8]]){
   const v=config[key];if(v!=null&&(!Number.isFinite(v)||v<min||v>max))throw Error('Invalid camera setting for '+key)
  }
  const profile=s.scope==='Seestar S50'?{lens:250,sensor:'IMX462',read:3}:s.scope==='Seestar S30'?{lens:150,sensor:'IMX662',read:4}:{lens:null,read:6};
  const marks=[[119,87],[49,51],[178,119]],scale=Math.min(w/s.width,h/s.height);
  const stars=config.stars||[],actual=stars.length>0;
  const theta=(config.angle||0)*Math.PI/180;
  const offset=a=>[119+(a.x*Math.cos(theta)-a.y*Math.sin(theta))*scale,87-(a.y*Math.cos(theta)+a.x*Math.sin(theta))*scale];
  const inside=([x,y])=>x>20&&x<w-20&&y>20&&y<h-20;
  const selected=[];
  if(actual){
   const choices=Workbench.candidates(stars,s,e.p.mag,theta);
   if(config.ref)choices.sort((a,b)=>(b.index===config.ref)-(a.index===config.ref));
   for(const a of choices){
    const xy=offset(a);
    if(!inside(xy)||[marks[0],...selected.map(offset)].some(([x,y])=>Math.hypot(x-xy[0],y-xy[1])<23))continue;
    if(stars.some(b=>b!==a&&b.mag<a.mag+2&&Math.hypot(b.x-a.x,b.y-a.y)*scale<8))continue;
    selected.push(a);if(selected.length===2)break
   }
   if(selected.length===2){marks[1]=offset(selected[0]);marks[2]=offset(selected[1])}else selected.length=0
  }
  const fieldAngle=(config.rotation||0)*Math.PI/180;
  const turn=(x,y,i)=>{
   const a=fieldAngle*(i/Math.max(1,count-1)-.5),c=Math.cos(a),b=Math.sin(a);
   return [119+c*(x-119)-b*(y-87),87+b*(x-119)+c*(y-87)]
  };
  const at=i=>marks.map(([x,y])=>turn(x,y,i));
  const step=Math.max(cadence*60,s.sec+(config.overhead??2)),span=e.half+s.pad+Math.min(60,Math.ceil(e.err));
  const count=Math.max(1,Math.min(900,Math.floor((span*120-s.sec)/step)+1));
  let hash=(e.n+131*run)>>>0;for(const c of e.p.name)hash=(hash*31+c.charCodeAt(0))>>>0;
  const rng=start=>{let state=start>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296}};
  const field=rng(hash),background=[];
  const intensity=m=>L.cap(2e5*(s.ap/50)**2*(s.sec/20)*10**(-.4*(m-10)),300,580000);
  if(actual)for(const a of stars){
   const [x,y]=offset(a);
   if(a.d<.002||selected.includes(a)||!selected.length&&marks.slice(1).some(([u,v])=>Math.hypot(x-u,y-v)<8))continue;
   if(x>=-20&&x<w+20&&y>=-20&&y<h+20)background.push([x,y,intensity(a.mag)])
  }
  else for(let i=0;i<85;i++){
   const x=field()*w,y=field()*h;
   if(marks.every(([a,b])=>Math.hypot(x-a,y-b)>21))background.push([x,y,300+field()**4*28000])
  }
  function exposure(index){
   if(!Number.isInteger(index)||index<0||index>=count)throw Error('End of session');
   const random=rng(hash+Math.imul(index+7,2246822519)),gauss=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());
   const t=(index-(count-1)/2)*step/60,mid=e.mid+60000*t;
   const tracking=config.tracking??1;
   const dx=tracking*(.22*gauss()+1.2*Math.sin(index*.074)),dy=tracking*(.18*gauss()+1.5*Math.sin(index*.047));
   const seeing=Math.max(.85,(config.seeing||1.46)+(conditions==='haze'?.52:0)+.06*gauss());
   const altitude=config.extinction&&e.p.unit?L.horizon(e.p,mid,s).lat:90;
   const air=1/Math.sin(Math.max(15,altitude)*Math.PI/180);
   const amp=(conditions==='clear'?1:1-.16*Math.exp(-(((t+e.half+s.pad*.48)/7)**2)))*10**(-.4*(config.extinction||0)*(air-1));
   // Approximate the velocity during the shutter interval in synthetic pixels.
   const vx=tracking*1.2*.074*Math.cos(index*.074),vy=tracking*1.5*.047*Math.cos(index*.047);
   const omega=fieldAngle/Math.max(1,count-1);
   const sky=((conditions==='haze'?1400:360)+(config.sky||0)+(config.moon||0))*Math.max(.1,s.sec/20);
   const pixels=new Float32Array(w*h),scatter=L.cap(L.scatter(e.p,s)/100,.001,.18);
   function star(x,y,flux){
    [x,y]=turn(x,y,index);
    const tx=(vx-omega*(y-87))*s.sec/step,ty=(vy+omega*(x-119))*s.sec/step;
    const a=seeing**2+tx*tx/12,b=tx*ty/12,d=seeing**2+ty*ty/12,det=a*d-b*b;
    const z=flux*amp/(2*Math.PI*Math.sqrt(det));
    x+=dx;y+=dy;
    for(let j=Math.max(0,Math.floor(y-9));j<Math.min(h,y+9);j++)
    for(let i=Math.max(0,Math.floor(x-9));i<Math.min(w,x+9);i++)
     pixels[j*w+i]+=z*Math.exp(-(d*(x-i)**2+a*(y-j)**2-2*b*(x-i)*(y-j))/(2*det))
   }
   for(const a of background)star(...a);
   const f=L.cap(2e5*(s.ap/50)**2*(s.sec/20)*10**(-.4*(e.p.mag-10)),26000,580000);
   star(...marks[0],f*(1+scatter*gauss())*(config.curve||L.curve)(t,e.half,e.p.depth)/100);
   star(...marks[1],(selected.length?intensity(selected[0].mag):380000)*(1+.003*gauss()));star(...marks[2],(selected.length?intensity(selected[1].mag):260000)*(1+.004*gauss()));
   const cards={SIMPLE:true,BITPIX:16,NAXIS:2,NAXIS1:w,NAXIS2:h,BZERO:32768,BSCALE:1,SIMULATE:true,OBJECT:e.p.name,INSTRUME:'GAIA VIRTUAL',TELESCOP:s.scope,FOCALLEN:profile.lens||0,'DATE-OBS':new Date(mid-500*s.sec).toISOString().slice(0,-1),TIMESYS:'UTC',EXPTIME:s.sec,APERTURE:s.ap,FRAMEID:index+1,SIMSKY:sky,SIMREAD:config.readNoise??profile.read,SIMROT:config.rotation||0,SIMSTEP:step,SIMBLUR:seeing};
   if(actual){
    const a=-theta+fieldAngle*(index/Math.max(1,count-1)-.5);
    Object.assign(cards,{CTYPE1:'RA---TAN',CTYPE2:'DEC--TAN',CRVAL1:e.p.ra,CRVAL2:e.p.dec,CRPIX1:120+dx,CRPIX2:88+dy,CD1_1:-Math.cos(a)/scale,CD1_2:-Math.sin(a)/scale,CD2_1:-Math.sin(a)/scale,CD2_2:Math.cos(a)/scale})
   }
   const header=Object.entries(cards).map(([k,v])=>(k.padEnd(8)+'= '+(typeof v==='string'?"'"+v.replace(/[^ -~]|'/g,' ')+"'":String(v===true?'T':v).padStart(20))).padEnd(80)).join('')+'END';
   const bytes=new Uint8Array(2880*Math.ceil(1+w*h*2/2880));
   bytes.set(new TextEncoder().encode(header.padEnd(2880)));
   const view=new DataView(bytes.buffer);
   for(let i=0;i<pixels.length;i++){
    const v=Math.max(0,pixels[i]+sky+(config.moon||0)*Math.max(.1,s.sec/20)*.4*(i%w/(w-1)-.5));
    view.setInt16(2880+i*2,Math.round(L.cap(v+gauss()*Math.sqrt(v+(config.readNoise??profile.read)**2),0,65535))-32768)
   }
   return bytes.buffer
  }
  const nearby=background.filter(([x,y])=>Math.hypot(x-119,y-87)<8).length;
  const blended=background.reduce((sum,[x,y,f])=>sum+(Math.hypot(x-119,y-87)<6?f:0),0);
  const target=L.cap(2e5*(s.ap/50)**2*(s.sec/20)*10**(-.4*(e.p.mag-10)),26000,580000);
  return {blend:blended/(blended+target),scale:3600/scale,count,step,marks:at(0),at,exposure,actual,selected,profile,config,nearby}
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
