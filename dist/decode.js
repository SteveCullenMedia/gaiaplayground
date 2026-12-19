// Gzip wraps one bit plane per column. Decode one page at a time, directly on demand.
async function unpackLocal(bytes,n,start){
 if(new Uint8Array(bytes)[0]===31){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  bytes=await new Response(stream).arrayBuffer()
 }
 const h=new Uint32Array(bytes,0,4),groups=h[2],off=16+32*groups;
 if(h[0]!==0x36414947||h[1]!==n||h[3]!==start||off+29*n!==bytes.byteLength||n%8)throw Error('Invalid star file');
 const src=new Uint8Array(bytes,off),stride=n/8,words=new Uint32Array(29*n/4),hi=new Int32Array(256),lo=new Int32Array(256);
 for(let i=0;i<256;i++){
  for(let b=0;b<4;b++){
   hi[i]|=((i>>>(7-b))&1)<<(b*8);
   lo[i]|=((i>>>(3-b))&1)<<(b*8)
  }
 }
 for(let col=0;col<29;col++){
  let out=col*n/4;
  for(let j=col*n;j<col*n+stride;j++){
   let a=0,b=0;
   for(let k=0;k<8;k++){
    const x=src[j+k*stride];a=(a<<1)|hi[x];b=(b<<1)|lo[x]
   }
   words[out++]=a;words[out++]=b
  }
 }
 const data=new Uint8Array(words.buffer),u=new Uint8Array(off+36*n);
 u.set(new Uint8Array(bytes,0,off));new Uint32Array(u.buffer)[0]=0x41594147;
 const v=new Float32Array(u.buffer,off,n*7),s=new Int16Array(u.buffer,off,n*14),box=new Float32Array(u.buffer,16,groups*8);
 const idOff=off+28*n;
 for(let c=0;c<8;c++){
  for(let i=0,j=(21+c)*n,k=idOff+c;i<n;i++,j++,k+=8)u[k]=data[j]
 }
 function short(c,i){return ((data[c*n+i]|(data[(c+1)*n+i]<<8))<<16)>>16}
 let next=0;
 for(let a=0;a<box.length;a+=8){
  const end=box[a]+box[a+1],q=box[a+7];
  if(box[a]!==next||end>n||!Number.isFinite(q)||q<=0)throw Error('Invalid bounds');
  for(let i=next;i<end;i++){
   const j=i*7,k=2*j,fac=data[n*20+i];
   const x=Math.fround(box[a+2]+Math.fround(short(0,i)*q)),y=Math.fround(box[a+3]+Math.fround(short(2,i)*q)),z=Math.fround(box[a+4]+Math.fround(short(4,i)*q));
   v[j]=x;v[j+1]=y;v[j+2]=z;
   const dx=short(6,i)*4,dy=short(8,i)*4,dz=short(10,i)*4;
   const rv=Math.round((x*dx+y*dy+z*dz)/Math.sqrt(x*x+y*y+z*z))+short(12,i);
   s[k+6]=Math.max(-32767,Math.min(32767,Math.round(dx/fac)));s[k+7]=Math.max(-32767,Math.min(32767,Math.round(dy/fac)));s[k+8]=Math.max(-32767,Math.min(32767,Math.round(dz/fac)));
   s[k+9]=Math.round(rv/fac);s[k+10]=short(14,i)*10;s[k+11]=short(16,i)*10;
   s[k+12]=short(18,i);s[k+13]=fac
  }
  next=end
 }
 if(next!==n)throw Error('Incomplete page');
 return u.buffer
}

self.onmessage=async e=>{
 try{
  const bytes=await unpackLocal(...e.data);
  self.postMessage(bytes,[bytes])
 }catch(err){self.postMessage(null)}
}
