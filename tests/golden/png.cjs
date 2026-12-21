// Minimal PNG codec and image comparison for the golden suite. Node built-ins only (zlib), so the suite
// needs nothing but Playwright. Supports 8-bit RGB and RGBA, non-interlaced, which is what Chromium emits.
const zlib=require('zlib');
const SIG=Buffer.from([137,80,78,71,13,10,26,10]);
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc=buf=>{let c=0xffffffff;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0};
function chunk(type,data){const out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length,0);out.write(type,4,'latin1');data.copy(out,8);out.writeUInt32BE(crc(out.subarray(4,8+data.length)),8+data.length);return out}

// Returns {w,h,data} with data as RGBA bytes.
function decode(buf){
 if(!buf.subarray(0,8).equals(SIG))throw Error('not a PNG');
 let pos=8,w,h,depth,type,interlace;const idat=[];
 while(pos<buf.length){
  const len=buf.readUInt32BE(pos),name=buf.toString('latin1',pos+4,pos+8),body=buf.subarray(pos+8,pos+8+len);
  if(name==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);depth=body[8];type=body[9];interlace=body[12]}
  else if(name==='IDAT')idat.push(body);else if(name==='IEND')break;
  pos+=12+len
 }
 if(depth!==8||(type!==2&&type!==6)||interlace)throw Error('unsupported PNG (need 8-bit RGB/RGBA, non-interlaced)');
 const bpp=type===6?4:3,stride=w*bpp,raw=zlib.inflateSync(Buffer.concat(idat)),px=Buffer.alloc(h*stride);
 for(let y=0;y<h;y++){
  const f=raw[y*(stride+1)],src=y*(stride+1)+1,dst=y*stride;
  for(let x=0;x<stride;x++){
   const a=x>=bpp?px[dst+x-bpp]:0,b=y?px[dst-stride+x]:0,c=x>=bpp&&y?px[dst-stride+x-bpp]:0;let v=raw[src+x];
   if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;
   else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c}
   px[dst+x]=v&255
  }
 }
 const data=Buffer.alloc(w*h*4);
 for(let i=0;i<w*h;i++){data[i*4]=px[i*bpp];data[i*4+1]=px[i*bpp+1];data[i*4+2]=px[i*bpp+2];data[i*4+3]=bpp===4?px[i*bpp+3]:255}
 return {w,h,data}
}

// Encodes as 8-bit RGB with a per-row choice among the five filters (smallest sum of absolute residuals).
function encode({w,h,data}){
 const stride=w*3,rows=Buffer.alloc(h*(stride+1)),cur=Buffer.alloc(stride),prev=Buffer.alloc(stride);
 const cand=[0,1,2,3,4].map(()=>Buffer.alloc(stride));
 for(let y=0;y<h;y++){
  for(let x=0;x<w;x++){cur[x*3]=data[(y*w+x)*4];cur[x*3+1]=data[(y*w+x)*4+1];cur[x*3+2]=data[(y*w+x)*4+2]}
  let best=0,bestSum=Infinity;
  for(let f=0;f<5;f++){
   let sum=0;
   for(let x=0;x<stride;x++){
    const a=x>=3?cur[x-3]:0,b=prev[x],c=x>=3?prev[x-3]:0;let p=0;
    if(f===1)p=a;else if(f===2)p=b;else if(f===3)p=(a+b)>>1;
    else if(f===4){const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);p=pa<=pb&&pa<=pc?a:pb<=pc?b:c}
    const r=(cur[x]-p)&255;cand[f][x]=r;sum+=r<128?r:256-r
   }
   if(sum<bestSum){bestSum=sum;best=f}
  }
  rows[y*(stride+1)]=best;cand[best].copy(rows,y*(stride+1)+1);cur.copy(prev)
 }
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([SIG,chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

// 2x2 box average. Averaging keeps the baseline deterministic, keeps each file under 300 KB, and
// ignores single-pixel shimmer in dense starfields. Odd trailing rows or columns are dropped.
function halve({w,h,data}){
 const nw=w>>1,nh=h>>1,out=Buffer.alloc(nw*nh*4);
 for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)for(let c=0;c<4;c++){
  const i=((2*y)*w+2*x)*4+c;
  out[(y*nw+x)*4+c]=(data[i]+data[i+4]+data[i+w*4]+data[i+w*4+4]+2)>>2
 }
 return {w:nw,h:nh,data:out}
}

// Compares two same-size images. A pixel differs when any channel is off by more than `tol`.
// Also reports the largest mean absolute channel difference over `block`x`block` tiles, which catches a
// colour shift that stays under the per-pixel tolerance. Returns a red-on-dim diff image for humans.
function compare(a,b,{tol=8,block=8}={}){
 if(a.w!==b.w||a.h!==b.h)return {sizeMismatch:true,fraction:1,diffPixels:a.w*a.h,blockMean:255,blockAt:[0,0]};
 const {w,h}=a,diff=Buffer.alloc(w*h*4);let count=0;
 const sums=new Float64Array(Math.ceil(w/block)*Math.ceil(h/block)),bw=Math.ceil(w/block);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;let worst=0,total=0;
  for(let c=0;c<3;c++){const d=Math.abs(a.data[i+c]-b.data[i+c]);if(d>worst)worst=d;total+=d}
  sums[(y/block|0)*bw+(x/block|0)]+=total/3;
  if(worst>tol){count++;diff[i]=255;diff[i+1]=0;diff[i+2]=0}
  else{const g=a.data[i]*.25;diff[i]=diff[i+1]=diff[i+2]=g}
  diff[i+3]=255
 }
 let blockMean=0,blockAt=[0,0];
 for(let k=0;k<sums.length;k++){
  const bx=k%bw,by=k/bw|0,n=Math.min(block,w-bx*block)*Math.min(block,h-by*block),m=sums[k]/n;
  if(m>blockMean){blockMean=m;blockAt=[bx*block,by*block]}
 }
 return {fraction:count/(w*h),diffPixels:count,blockMean,blockAt,diff:{w,h,data:diff}}
}
module.exports={decode,encode,halve,compare};
