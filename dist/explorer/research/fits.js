'use strict';
// Read one plane at a time. Coordinates below are zero-based pixel centres, row 0 at bottom.
const Frames=(()=>{
 const median=a=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
 function read(buffer){
  const view=new DataView(buffer),header={},ascii=new TextDecoder('ascii');
  let i=0;
  for(;i<Math.min(288000,buffer.byteLength-79);i+=80){
   const row=ascii.decode(new Uint8Array(buffer,i,80)),key=row.slice(0,8).trim();
   if(key==='END')break;
   if(row[8]!=='='||!key)continue;
   let value=row.slice(10).split('/')[0].trim();
   header[key]=value==="T"?true:value==="F"?false:value.startsWith("'")?value.slice(1,value.lastIndexOf("'")).trim():Number(value.replace('D','E'))
  }
  const h=header,w=h.NAXIS1,ht=h.NAXIS2,kind=h.BITPIX,offset=2880*Math.ceil((i+80)/2880),size=Math.abs(kind)/8;
  if(!('SIMPLE'in h)||h.NAXIS!==2||![8,16,32,-32,-64].includes(kind)||!Number.isSafeInteger(w)||!Number.isSafeInteger(ht)||Math.min(w,ht)<24||w*ht>26000000||offset+w*ht*size>buffer.byteLength)throw Error('Expected a complete, uncompressed 2D FITS image up to 26 MP.');
  const pixels=new Float32Array(w*ht),getter=({8:'getUint8',16:'getInt16',32:'getInt32','-32':'getFloat32','-64':'getFloat64'})[kind];
  for(let k=0;k<pixels.length;k++)pixels[k]=view[getter](offset+k*size)*(h.BSCALE??1)+(h.BZERO||0);
  const date=h['DATE-OBS']||'',exp=h.EXPTIME??h.EXPOSURE;
  const mid=(h.TIMESYS&&h.TIMESYS!=='UTC'||typeof date!=='string'||!date.includes('T')||!(exp>0))?NaN:Date.parse(/Z$|[+-]\d\d:\d\d$/.test(date)?date:date+'Z')+500*exp;
  const max=h.SATURATE??(kind===16?(32767*(h.BSCALE??1)+(h.BZERO||0)):kind===8?255:Infinity);
  return {h,w,ht,pixels,mid,exp,max}
 }
 function preview(frame,c){
  const {pixels,w,ht}=frame,sub=[];
  for(let i=0;i<pixels.length;i+=Math.ceil(pixels.length/70000))if(Number.isFinite(pixels[i]))sub.push(pixels[i]);
  const bg=median(sub),lo=sub[Math.floor(.05*sub.length)],range=Math.max(.00001,sub[Math.floor(.999*sub.length)]-lo,3*(bg-lo));
  const scale=Math.min(1,1700/Math.max(w,ht));c.width=Math.round(scale*w);c.height=Math.round(scale*ht);
  const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   let v=pixels[(ht-1-Math.floor(y*ht/c.height))*w+Math.floor(x*w/c.width)],j=4*(y*c.width+x);
   im.data[j]=im.data[j+1]=im.data[j+2]=255*Math.asinh(14*Math.max(0,(v-lo)/range))/Math.asinh(14);im.data[j+3]=255
  }
  ctx.putImageData(im,0,0)
 }
 function measure(f,p,r=5){
  let [x,y]=p;
  const {pixels,w,ht,max}=f;
  if(!Number.isFinite(x+y)||r<2||r>20)throw Error('Invalid aperture');
  const scan=fn=>{
   const b=Math.ceil(2.6*r);
   if(x<b||x>=w-b||y<b||y>=ht-b)throw Error('Aperture too close to edge');
   for(let j=Math.floor(y-b);j<=Math.floor(y+b);j++)for(let i=Math.floor(x-b);i<=Math.floor(x+b);i++){
    const d=(i-x)**2+(j-y)**2,v=pixels[j*w+i];
    if(Number.isFinite(v))fn(i,j,d,v)
   }
  };
  let sky;
  for(let t=0;t<3;t++){
   const ring=[];scan((i,j,d,v)=>{if(d>2.56*r*r&&d<6.25*r*r)ring.push(v)});sky=median(ring);
   let xx=0,yy=0,weight=0;
   scan((i,j,d,v)=>{if(d<=r*r&&v>sky){const a=v-sky;weight+=a;xx+=i*a;yy+=j*a}});
   if(!(weight>0))throw Error('No signal');
   x=xx/weight;y=yy/weight
  }
  let flux=0,peak=-Infinity,n=0,noise=[];
  scan((i,j,d,v)=>{if(d<=r*r){n++;flux+=v-sky;peak=Math.max(peak,v)}else if(d>2.56*r*r&&d<6.25*r*r)noise.push(Math.abs(v-sky))});
  const sigma=median(noise)*1.4826;
  if(!(flux>5*sigma*Math.sqrt(n))||peak-sky<3*sigma||Math.hypot(x-p[0],y-p[1])>r)throw Error('Weak signal or drift');
  if(peak>=max)throw Error('Saturation');
  return {x,y,sky,peak,flux}
 }
 // Only simple, undistorted TAN solutions. No implied plate solve.
 function world(h,x,y){
  if(h.CTYPE1!=='RA---TAN'||h.CTYPE2!=='DEC--TAN'||(h.CUNIT1&&h.CUNIT1!=='deg')||(h.CUNIT2&&h.CUNIT2!=='deg')||h.CROTA2||Object.keys(h).some(k=>/^PV[12]_/.test(k)))return null;
  const a=x+1-h.CRPIX1,b=y+1-h.CRPIX2,k=Math.PI/180,d=h.CRVAL2*k;
  const cd=h.CD1_1!=null||h.CD1_2!=null;
  const u=k*(cd?(h.CD1_1||0)*a+(h.CD1_2||0)*b:h.CDELT1*((h.PC1_1??1)*a+(h.PC1_2||0)*b));
  const v=k*(cd?(h.CD2_1||0)*a+(h.CD2_2||0)*b:h.CDELT2*((h.PC2_1||0)*a+(h.PC2_2??1)*b));
  if(!Number.isFinite(u+v+d+h.CRVAL1))return null;
  const m=Math.cos(d)-v*Math.sin(d);
  return [(h.CRVAL1+Math.atan2(u,m)/k+360)%360,Math.atan2(Math.sin(d)+v*Math.cos(d),Math.hypot(m,u))/k]
 }
 return {read,preview,measure,world}
})();
if(typeof module!=='undefined')module.exports=Frames;
