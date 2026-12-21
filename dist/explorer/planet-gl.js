'use strict';
// GPU planet surfaces (WebGL2) on the StarGL context. Same opt-in flag
// (?gl=1 or localStorage['gaia.gl']='1'), same fallback and the same
// determinism rules as star-gl.js: the CPU paths in planet-art.js paint()
// and the plain rock branch of tours.js disk() stay the default and the
// reference. This file is a port of those paths, evaluated per fragment at
// the on-screen size instead of on a 32-256 px mesh. Every effect is
// illustrative unless a note below says otherwise; nothing here feeds
// photometry, radii, positions, orbital timing or measured flux. The output
// is a pure function of its inputs (no clock reads), so Studio frames
// repeat exactly. Any failure returns null and the caller keeps the CPU
// path for the rest of the session.
const PlanetGL=(()=>{
 const tau=Math.PI*2,{sqrt,max,min,cos,sin,floor}=Math;
 const LIMIT=8,LARGEST=1024,SMALLEST=16;
 let state=typeof StarGL!=='undefined'&&StarGL.active()?'idle':'off',reason=state==='off'?'flag off':'';
 let gl=null,canvas=null,program=null,slot=null,checked=false;
 const textures=new Map();
 const VERTEX=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
 // Mode 0: PlanetArt gas giant, 1: PlanetArt rocky world, 2: the plain rock
 // branch of tours.js disk() (bodies without baked art, e.g. radius
 // unknown). Every line mirrors the CPU code, which samples its maps with a
 // manual bilinear lookup; texelFetch reproduces that exactly (float32
 // height field, 8-bit tone and vein layers) without the sampler's
 // fixed-point weights.
 const FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D field;
uniform sampler2D art;
uniform ivec2 map;
uniform int mode;
uniform float size;
uniform vec3 light;
uniform vec4 clock;
uniform vec4 row;
uniform vec3 low,high,sun;
uniform vec4 style;
uniform vec4 extra;
out vec4 colour;
const float TAU=6.283185307179586,PI=3.141592653589793;
float ramp(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
float direct(float mu,float width){
 if(mu>=width)return mu;
 if(mu<=-width)return 0.;
 float x=mu/width,a=1.+x,b=1.-x*x;
 return width*(.25*a*a-.0377934092*b*b);
}
float F(int i,int j){return texelFetch(field,ivec2(i,j),0).r;}
vec2 A(int i,int j){return texelFetch(art,ivec2(i,j),0).rg*255.;}
void main(){
 float x=gl_FragCoord.x*2./size-1.,y=1.-gl_FragCoord.y*2./size;
 float r2=1.-x*x-y*y;
 if(r2<-2./size){colour=vec4(0.);return;}
 float alpha=min(1.,.5+r2*size*.25),z=sqrt(max(0.,r2));
 int w=map.x,h=map.y;
 float lon=atan(x,z)/TAU+.5,lat=asin(y)/PI+.5,sec=1./sqrt(1.-y*y);
 float lx=light.x,ly=light.y,phase=light.z;
 float incidence=x*lx+y*ly+z*phase,limb=1.-z;
 float heat=style.x,hot=style.y,white=style.z,fluff=style.w;
 vec3 c;
 // clock: spin (fractional turns), shear clock (radians), band count,
 // band offset. row: wind amplitude, accent, map width scale, unused.
 float shear=mode==0?.006*sin(lat*clock.z+clock.w)*sin(clock.y+lat*4.):0.;
 float turn=fract(clock.x+shear);
 float v=lat*float(h-1);
 int iy=min(h-2,int(floor(v)));
 float fy=v-float(iy);
 float u=(lon+turn)*float(w);
 int ix=int(floor(u));
 float fx=u-float(ix);
 int i0=ix%w,i1=(ix+1)%w;
 float a=F(i0,iy),d=F(i1,iy),e=F(i0,iy+1),f=F(i1,iy+1);
 if(mode==2){
  // tours.js disk(), non-stellar, no baked art: a, b, d, e there are
  // a, d, e, f here.
  float grain=mix(mix(a,d,fx),mix(e,f,fx),fy),lit=max(0.,incidence);
  float east=(z*lx-x*phase)*sec,south=(ly-y*incidence)*sec;
  float du=((d-a)*(1.-v+float(iy))+(f-e)*(v-float(iy)))*min(2.,sec);
  float dv=(e-a)*(1.-u+float(ix))+(f-d)*(u-float(ix));
  float slope=1.9*(east*du+south*dv);
  float relief=(.08*lit+.92*max(0.,lit-slope))*ramp(lit*10.);
  float amount=.012+(1.-.24*heat)*sqrt(relief)*max(.18,.87+grain*1.22)*(1.-.43*heat);
  float day=ramp((incidence+.15)*1.15),pool=heat*.19-.214-grain+day*.091;
  float melt=ramp(pool*7.5),fissure=ramp((.037-abs(pool+.062))*28.);
  float glow=heat*(.18+.87*day)*(.17+1.28*melt+.72*fissure)*(.55+.45*z);
  c=vec3(sun.r*amount+324.*glow+heat*lit*39.,sun.g*amount+glow*(43.+90.*glow+29.*white),sun.b*amount+glow*(4.+27.*glow+42.*white));
 }else{
  float width=extra.x,lit=direct(incidence,width);
  float grain=mix(mix(a,d,fx),mix(e,f,fx),fy);
  vec2 t0=A(i0,iy),t1=A(i1,iy),t2=A(i0,iy+1),t3=A(i1,iy+1);
  float hue=mix(mix(t0.x,t1.x,fx),mix(t2.x,t3.x,fx),fy)/255.;
  // The vein layer drifts with its own wind (planet-art.js paint()).
  float wind=mode==0?row.x*cos(lat*clock.z*.68+clock.w):0.;
  float sample_=u+(float(w)*wind+float(w));
  int base=int(floor(sample_));
  float fraction=sample_-float(base);
  int l=base%w,m=(base+1)%w;
  float v0=A(l,iy).y,v1=A(m,iy).y,v2=A(l,iy+1).y,v3=A(m,iy+1).y;
  float top=mix(v0,v1,fraction),bottom=mix(v2,v3,fraction);
  float line=mix(top,bottom,fy)/255.;
  if(mode==0){
   float accent=row.y,rimPower=extra.y,penumbra=extra.z,boost=extra.w;
   float rise=(z*lx-x*phase)*mix(v1-v0,v3-v2,fy)*min(2.,sec)+(ly-y*incidence)*(bottom-top);
   float shade=min(.37,max(0.,rise)*sec*(.0018+.0016*fluff)/(.38+lit+.6*width));
   float haze=line*(.14+.105*accent);
   float air=limb*limb*(.22+.78*limb*limb);
   float rim=rimPower*air*ramp((incidence+penumbra)/(penumbra+.09));
   float cloud=ramp((grain+.15)*3.15);
   float amount=(1.-.43*heat)*sqrt(lit)*max(.16,.96+grain*.86+haze)*(1.-.3*air)*(1.-shade);
   float glint=(haze*105.+cloud*21.)*amount;
   float glow=boost*heat*(.12+white*.14+.77*ramp((incidence+.24)*.92))*(.82+grain*.67)*(.68+.32*z);
   float tone=.16+.73*hue+.12*cloud;
   c=vec3(1.+sun.r*(mix(low.r,high.r,tone)*amount+glint*.85+(.45+.55*hot)*rim)+206.*glow,
    1.+sun.g*(mix(low.g,high.g,tone)*amount+glint+(.74-.08*hot)*rim)+(64.+114.*white)*glow,
    2.+sun.b*(mix(low.b,high.b,tone)*amount+glint*1.33+(1.-.57*hot)*rim)+(15.+119.*white)*glow);
  }else{
   float frost=row.z;
   float east=(z*lx-x*phase)*sec,south=(ly-y*incidence)*sec;
   float du=mix(d-a,f-e,fy)*min(2.,sec),dv=mix(e-a,f-d,fx);
   float slope=1.74*(east*du+south*dv);
   float rel=(.11*lit+.89*direct(incidence-slope,width))*ramp(lit*36.);
   float amount=(1.-.62*heat)*sqrt(rel)*max(.28,.94+grain*.95);
   float basin=ramp(.34+grain*1.34+hue*.35);
   float weight=.16+.42*hue+.42*basin;
   float cap=frost*ramp((abs(y)+.21*grain+.22*hue-.64)*4.1);
   float ice=cap*.71+frost*.29*line;
   float day=ramp((incidence+.15)*1.15);
   float melt=ramp((heat*.34-.13-.72*grain-.29*hue+.08*day)*3.8);
   float fissure=line*ramp(1.15-hue*.62+grain*.4);
   float glow=heat*(.28+.92*day)*(.026+1.13*melt+1.88*fissure)*(.58+.42*z);
   c=vec3(1.+sun.r*mix(mix(low.r,high.r,weight),212.,ice)*amount+350.*glow+heat*lit*27.,
    1.+sun.g*mix(mix(low.g,high.g,weight),232.,ice)*amount+glow*(49.+97.*glow+24.*white),
    2.+sun.b*mix(mix(low.b,high.b,weight),245.,ice)*amount+glow*(5.+26.*glow+40.*white));
  }
 }
 colour=vec4(clamp(c/255.,0.,1.)*alpha,alpha);
}`;
 function fail(why,error){
  if(state==='failed')return null;
  state='failed';reason=why;
  try{console.warn('PlanetGL: using CPU planet surfaces for this session ('+why+')',error?.message||'')}catch{}
  release();gl=null;program=null;
  return null
 }
 function compile(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader');
  return s
 }
 function init(){
  const shared=StarGL.shared();
  if(!shared)return fail('StarGL unavailable ('+StarGL.status().reason+')');
  ({gl,canvas}=shared);
  canvas.addEventListener('webglcontextlost',()=>fail('context lost'));
  program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,VERTEX));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAGMENT));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'link');
  slot={};
  for(const n of ['field','art','map','mode','size','light','clock','row','low','high','sun','style','extra'])slot[n]=gl.getUniformLocation(program,n);
  gl.useProgram(program);gl.uniform1i(slot.field,2);gl.uniform1i(slot.art,3);
  state='ready';reason='';
  return true
 }
 // Exact texel values, read with texelFetch: the height field as 32-bit
 // floats (the CPU's Float32Array), tone and vein as 8-bit pairs. No
 // filtering is needed, so no float-linear extension either.
 function texture(format,channels,type,width,height,data){
  const t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,format,width,height,0,channels,type,data);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  return t
 }
 function upload(key,map){
  let entry=textures.get(key);
  if(entry&&entry.map===map){textures.delete(key);textures.set(key,entry);return entry}
  if(entry)drop(key);
  const {field,width,height,art}=map;
  const pair=new Uint8Array(width*height*2);
  if(art)for(let i=0;i<width*height;i++){pair[2*i]=art.tone[i];pair[2*i+1]=art.vein[i]}
  entry={map,field:texture(gl.R32F,gl.RED,gl.FLOAT,width,height,field),art:texture(gl.RG8,gl.RG,gl.UNSIGNED_BYTE,width,height,pair)};
  textures.set(key,entry);
  while(textures.size>LIMIT)drop(textures.keys().next().value);
  if(gl.getError()!==gl.NO_ERROR)throw Error('texture upload');
  return entry
 }
 function drop(key){
  const e=textures.get(key);textures.delete(key);
  if(!e||!gl)return;
  gl.deleteTexture(e.field);gl.deleteTexture(e.art)
 }
 function release(){for(const key of [...textures.keys()])drop(key)}
 // Per-frame constants, derived exactly as planet-art.js paint() and the
 // plain branch of tours.js disk() derive them. Exposed for tests.
 function uniforms(o){
  const {map,style:s,t,phase=0,light=0,host,distance}=o,art=map.art;
  const az=sqrt(max(0,1-phase*phase)),u={light:[-az*cos(light),-az*sin(light),phase]};
  const wrap=x=>x-floor(x);
  if(!art){
   u.mode=2;u.clock=[wrap(.23*t),0,0,0];u.row=[0,0,0,0];
   u.low=u.high=[0,0,0];u.sun=s.tint;u.style=[s.heat||0,s.hot||0,s.white||0,s.fluff||0];u.extra=[0,0,0,0];
   return u
  }
  const gas=s.gas,radius=host?.radius,width=radius>0&&distance>radius?radius/distance:0;
  const pal=PlanetArt.palette(art,s);
  u.mode=gas?0:1;
  // Wrap the spin and the shear clock in double precision so long films
  // and negative seeks keep float32 accuracy in the shader.
  u.clock=[wrap(t*(gas?.36:.22)*art.base),(t*3.6)%tau,map.bands,map.offset];
  u.row=[gas?(.006+.007*art.accent)*sin(2.7*t+art.phase):0,art.accent,s.temp?((x=>x<=0?0:x>=1?1:x*x*(3-2*x))((320-s.temp)/143)):0,0];
  u.low=pal.slice(0,3);u.high=pal.slice(3);u.sun=PlanetArt.sunlight(host?.temp);
  u.style=[s.heat,s.hot,s.white,s.fluff];
  const backlit=max(0,-phase);
  u.extra=[width,gas?(78+s.fluff*62)*(1+.95*backlit*backlit):0,.105+.12*s.fluff+width*.55,art.blue?.25:1];
  return u
 }
 function pixels(r,ctx){return typeof StarGL!=='undefined'?StarGL.pixels(r,ctx):2*r}
 function bucket(n){return StarGL.bucket(n)}
 // Render one planet and return the canvas for an immediate drawImage in
 // the same task (the buffer is not preserved). Returns null to fall back.
 function disk(o){
  if(state==='off'||state==='failed')return null;
  try{
   if(state==='idle'&&!init())return null;
   if(gl.isContextLost())return fail('context lost');
   const {map,style}=o;
   if(!map?.field||!style)return null;
   // The plain gas branch of disk() is unreachable while planet-art.js is
   // loaded; decline it rather than carry an untested port.
   if(!map.art&&style.gas)return null;
   const size=o.size>0?Math.round(o.size):bucket(pixels(o.radius,o.context));
   if(canvas.width!==size){canvas.width=canvas.height=size}
   const entry=upload(o.key,map),u=uniforms(o);
   gl.viewport(0,0,size,size);
   gl.useProgram(program);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,entry.field);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,entry.art);
   gl.uniform2i(slot.map,map.width,map.height);gl.uniform1i(slot.mode,u.mode);gl.uniform1f(slot.size,size);
   gl.uniform3fv(slot.light,u.light);gl.uniform4fv(slot.clock,u.clock);gl.uniform4fv(slot.row,u.row);
   gl.uniform3fv(slot.low,u.low);gl.uniform3fv(slot.high,u.high);gl.uniform3fv(slot.sun,u.sun);
   gl.uniform4fv(slot.style,u.style);gl.uniform4fv(slot.extra,u.extra);
   gl.drawArrays(gl.TRIANGLES,0,3);
   if(!checked){
    if(gl.getError()!==gl.NO_ERROR)return fail('first frame check');
    checked=true
   }
   return canvas
  }catch(e){return fail('error',e)}
 }
 return {
  active:()=>(state==='idle'||state==='ready')&&StarGL.active(),
  status:()=>({state,reason,textures:textures.size,size:canvas?.width||0}),
  disk,uniforms,release
 }
})();
