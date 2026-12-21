'use strict';
// GPU stellar photosphere (WebGL2). Opt-in with ?gl=1 or
// localStorage['gaia.gl']='1'; the CPU path in tours.js disk() stays the
// default. This is a port of that path, not a new model: the same baked
// maps, frame, spin, limb darkening, waves, gravity darkening and colour
// formulas, evaluated per fragment at the on-screen size instead of on a
// 96 or 384 px mesh. Every effect is illustrative (see tours.js); nothing
// here feeds photometry, radii, positions or timing. The output is a pure
// function of its inputs: no clock reads, so Studio frames repeat exactly.
// Any failure, including context loss, returns null and the caller keeps
// the CPU path for the rest of the session.
const StarGL=(()=>{
 const tau=Math.PI*2,{sqrt,max,min,cos,sin,abs,ceil,log2}=Math;
 const clamp=(x,a,b)=>min(b,max(a,x));
 const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 // Bounded caches: textures for a few recent stars (about 3.5 MB of GPU
 // memory each at 768x384) and one drawing buffer of at most 1024 px.
 const LIMIT=4,LARGEST=1024,SMALLEST=16;
 let wanted=false;
 try{wanted=new URLSearchParams(location.search).get('gl')==='1'}catch{}
 try{wanted||=localStorage.getItem('gaia.gl')==='1'}catch{}
 let state=wanted?'idle':'off',reason=wanted?'':'flag off',gl=null,canvas=null,program=null,slot=null,checked=false;
 const textures=new Map();
 const VERTEX=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
 // Each line mirrors tours.js disk() for a stellar body. Pixel (col,row)
 // of the CPU mesh has its centre at gl_FragCoord (col+.5, size-row-.5).
 const FRAGMENT=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D field;
uniform sampler2D wave;
uniform mat3 frame;
uniform vec2 map;
uniform float size,turn;
uniform vec4 cycle;
uniform vec3 tint;
uniform vec4 look;
uniform bool waves,rapid;
out vec4 colour;
const float TAU=6.283185307179586,PI=3.141592653589793;
void main(){
 float x=gl_FragCoord.x*2./size-1.,y=1.-gl_FragCoord.y*2./size;
 float r2=1.-x*x-y*y;
 if(r2<-2./size){colour=vec4(0.);return;}
 float alpha=min(1.,.5+r2*size*.25),z=sqrt(max(0.,r2));
 // starUV(): invert the orthonormal frame at the visible normal.
 vec3 q=frame*vec3(x,y,z);
 float lon=abs(q.x)+abs(q.z)>0.?atan(q.x,q.z):0.;
 float u=fract(lon/TAU+.5+turn),v=asin(clamp(q.y,-1.,1.))/PI+.5;
 // Texel centres sit at integer map coordinates, as in the CPU bilinear
 // lookup: longitude repeats, latitude clamps.
 vec2 st=vec2(u+.5/map.x,(v*(map.y-1.)+.5)/map.y);
 vec4 s=texture(field,st);
 float grain=s.r,cyc=s.g*cycle.x+s.b*cycle.y;
 float darken=look.x,convection=look.y,warmth=look.z,limb=1.-z;
 vec3 c;
 if(waves){
  vec2 w=texture(wave,st).rg;
  float ripple=cyc+w.x*cycle.z+w.y*cycle.w;
  float pole=q.y,gravity=rapid?.32*(pole*pole-.33):0.;
  float contrast=gravity+ripple+.58*grain;
  float l=(1.-(darken+.16*limb)*limb)*(1.+contrast);
  float light=l-.45*max(0.,l-1.),white=max(0.,contrast)*118.;
  c=vec3(tint.r*light+white,tint.g*light+.78*white,tint.b*(.47+.53*light-.07*limb)+.53*white);
 }else{
  float activity=(grain+cyc)*convection;
  float l=(1.-(darken+.23*limb)*limb)*max(.06,1.+activity);
  float intensity=l-.68*max(0.,l-.78),facula=max(0.,activity-.13)*(60.+185.*limb);
  float cool=max(0.,-activity-.08);
  c=vec3(tint.r*intensity+facula,
   tint.g*intensity*(1.-.085*limb-.21*cool-(.10+.1*limb)*warmth)+facula,
   max(13.,tint.b)*intensity*max(0.,1.-.23*limb-.39*cool-(.18+.18*limb)*warmth)+facula);
 }
 colour=vec4(clamp(c/255.,0.,1.)*alpha,alpha);
}`;
 function fail(why,error){
  if(state==='failed')return null;
  state='failed';reason=why;
  try{console.warn('StarGL: using CPU stellar surfaces for this session ('+why+')',error?.message||'')}catch{}
  release();gl=null;program=null;
  return null
 }
 function compile(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader');
  return s
 }
 function init(){
  canvas=document.createElement('canvas');canvas.width=canvas.height=SMALLEST;
  // Never retry after a loss: the session stays on the CPU path.
  canvas.addEventListener('webglcontextlost',()=>fail('context lost'));
  canvas.addEventListener('webglcontextrestored',()=>{release()});
  gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'default'});
  if(!gl)return fail('WebGL2 unavailable');
  program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,VERTEX));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAGMENT));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'link');
  gl.useProgram(program);
  slot={};
  for(const n of ['field','wave','frame','map','size','turn','cycle','tint','look','waves','rapid'])slot[n]=gl.getUniformLocation(program,n);
  gl.uniform1i(slot.field,0);gl.uniform1i(slot.wave,1);
  gl.bindVertexArray(gl.createVertexArray());
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  state='ready';reason='';
  return true
 }
 // Half floats are filterable in core WebGL2 (32-bit floats are not on
 // most iOS devices). Field and wave values span about +-2 and +-112, so
 // the 11-bit mantissa keeps errors under a tenth of an output level.
 function texture(format,channels,width,height,data){
  const t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,format,width,height,0,channels,gl.FLOAT,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t
 }
 function upload(key,map){
  let entry=textures.get(key);
  if(entry&&entry.map===map){textures.delete(key);textures.set(key,entry);return entry}
  if(entry)drop(key);
  const {field,width,height,photosphere:star}=map,size=width*height;
  const packed=new Float32Array(size*4);
  for(let i=0;i<size;i++){packed[4*i]=field[i];packed[4*i+1]=star.a[i];packed[4*i+2]=star.b[i]}
  entry={map,field:texture(gl.RGBA16F,gl.RGBA,width,height,packed),wave:null};
  if(star.waves){
   const pair=new Float32Array(size*2);
   for(let i=0;i<size;i++){pair[2*i]=star.c[i];pair[2*i+1]=star.d[i]}
   entry.wave=texture(gl.RG16F,gl.RG,width,height,pair)
  }else entry.wave=entry.field;
  textures.set(key,entry);
  while(textures.size>LIMIT)drop(textures.keys().next().value);
  if(gl.getError()!==gl.NO_ERROR)throw Error('texture upload');
  return entry
 }
 function drop(key){
  const e=textures.get(key);textures.delete(key);
  if(!e||!gl)return;
  gl.deleteTexture(e.field);if(e.wave!==e.field)gl.deleteTexture(e.wave)
 }
 function release(){for(const key of [...textures.keys()])drop(key)}
 // Device pixels for a disk of radius r drawn through ctx. Using the
 // target context's transform (not window.devicePixelRatio) keeps an
 // exported film identical on every display.
 function pixels(r,ctx){
  let scale=globalThis.devicePixelRatio||1;
  const m=ctx?.getTransform?.();
  if(m){const s=sqrt(abs(m.a*m.d-m.b*m.c));if(s>0&&Number.isFinite(s))scale=s}
  return 2*r*scale
 }
 // Round up to eighth-octave steps so a zoom resizes the drawing buffer
 // every ~9% of radius, not every frame. Detail is set by the 768 px map,
 // so these steps are not visible (unlike the CPU 96/384 switch).
 function bucket(n){
  if(!(n>0))return SMALLEST;
  const k=ceil(log2(clamp(n,SMALLEST,LARGEST))*8-1e-9)/8;
  return min(LARGEST,2*ceil(2**k/2))
 }
 // Uniforms derived exactly as in tours.js disk(). Exposed for tests.
 function uniforms(o){
  const star=o.map.photosphere,t=o.t;
  const T=clamp((o.temp||5600)/100,18,300);
  const red=T<=66?255:329.7*(T-60)**(-.133);
  const green=T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755);
  const blue=T>=66?255:138.52*Math.log(T-10)-305;
  const rate=star.waves?1.27:2.45;
  return {
   turn:((star.spin*t)%1+1)%1,
   cycle:[cos(t*rate),sin(t*rate),cos(t*2.08)/1800,sin(t*2.08)/1800],
   tint:[red,green,blue],
   look:[.48-.19*ramp((T-45)/55),1-.57*ramp((T-57)/30),1-ramp((T-38)/40),0],
   waves:!!star.waves,rapid:!!star.rapid
  }
 }
 // A line-by-line JavaScript copy of the shader's UV maths for tests:
 // fragment (fx,fy) of a size px target to map texel coordinates.
 function uv(frame,size,fx,fy,turn,width,height){
  const x=fx*2/size-1,y=1-fy*2/size,r2=1-x*x-y*y;
  if(r2<-2/size)return null;
  const z=sqrt(max(0,r2)),m=frame;
  const a=m[0]*x+m[3]*y+m[6]*z,b=m[1]*x+m[4]*y+m[7]*z,d=m[2]*x+m[5]*y+m[8]*z;
  const lon=abs(a)+abs(d)>0?Math.atan2(a,d):0;
  const s=lon/tau+.5+turn,u=s-Math.floor(s),v=Math.asin(clamp(b,-1,1))/Math.PI+.5;
  return [u*width,v*(height-1),b]
 }
 // The one WebGL2 context, shared with planet-gl.js (Safari limits how many
 // contexts can be live). Null when the flag is off or the context failed.
 function shared(){
  if(state==='off'||state==='failed')return null;
  try{if(state==='idle'&&!init())return null}catch(e){return fail('error',e)}
  return gl.isContextLost()?fail('context lost'):{gl,canvas}
 }
 // Render one star and return the canvas for an immediate drawImage in
 // the same task (the buffer is not preserved). Returns null to fall back.
 function disk(o){
  if(state==='off'||state==='failed')return null;
  try{
   if(state==='idle'&&!init())return null;
   if(gl.isContextLost())return fail('context lost');
   const map=o.map,star=map?.photosphere;
   if(!star||!o.frame||o.frame.length!==9)return null;
   const size=o.size>0?clamp(Math.round(o.size),SMALLEST,LARGEST):bucket(pixels(o.radius,o.context));
   if(canvas.width!==size){canvas.width=canvas.height=size}
   const entry=upload(o.key,map),u=uniforms(o);
   gl.viewport(0,0,size,size);
   gl.useProgram(program);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.field);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,entry.wave);
   gl.uniformMatrix3fv(slot.frame,false,o.frame);
   gl.uniform2f(slot.map,map.width,map.height);
   gl.uniform1f(slot.size,size);gl.uniform1f(slot.turn,u.turn);
   gl.uniform4fv(slot.cycle,u.cycle);gl.uniform3fv(slot.tint,u.tint);gl.uniform4fv(slot.look,u.look);
   gl.uniform1i(slot.waves,u.waves?1:0);gl.uniform1i(slot.rapid,u.rapid?1:0);
   gl.drawArrays(gl.TRIANGLES,0,3);
   if(!checked){
    // One-time check after the first draw (no readback: it would stall
    // the GPU). Upload errors are checked as each texture is created.
    if(gl.getError()!==gl.NO_ERROR)return fail('first frame check');
    checked=true
   }
   return canvas
  }catch(e){return fail('error',e)}
 }
 return {
  active:()=>state==='idle'||state==='ready',
  status:()=>({state,reason,textures:textures.size,size:canvas?.width||0}),
  disk,pixels,bucket,uniforms,uv,release,shared
 }
})();
