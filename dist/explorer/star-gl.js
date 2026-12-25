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
//
// Task 020 adds star classes on this path only (mode 1; mode 0 is the
// line-by-line CPU port kept for parity tests): Roche shape and Espinosa
// Lara & Rieutord (2011) gravity darkening for curated rotators, granule
// size from log g sampled in 3D (no polar pinch), big spots and a
// film-clock flare schedule at published rates for active M dwarfs,
// smooth compact stars and period-scaled pulsation. Shapes are drawn about
// the catalog radius as the volume-equivalent radius; photometry, radii,
// positions and timing never read anything from here.
//
// Task 021: quality tiers and measured inputs. high is the task 020
// output; medium and low draw at 0.75x and 0.5x resolution and drop noise
// samples (see the detail uniform), never a physical effect.
// The tier comes from the star's on-screen size and a rolling frame-time
// governor with hysteresis (the only clock read in this file); ?glq=high,
// medium or low forces one, and while Studio holds StarGL.film(true) (preview and export)
// it is always high, so films repeat exactly. Where HostParams (task 019)
// has a value for Teff, radius, mass, v sin i or rotation period, the class
// features use it ahead of the catalog and the StellarClass tables, and the
// notes name which source each input came from.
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
 const TIERS=Object.freeze({high:Object.freeze({scale:1,detail:2}),medium:Object.freeze({scale:.75,detail:1}),low:Object.freeze({scale:.5,detail:0})});
 const ORDER=['low','medium','high'];
 let forced=null,lastDraw=null;
 try{const q=new URLSearchParams(location.search).get('glq');if(q in TIERS)forced=q}catch{}
 const VERTEX=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
 // Each line mirrors tours.js disk() for a stellar body. Pixel (col,row)
 // of the CPU mesh has its centre at gl_FragCoord (col+.5, size-row-.5).
 const FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D field;
uniform sampler2D wave;
uniform mat3 frame;
uniform vec2 map;
uniform float size,turn;
uniform vec4 cycle;
uniform vec3 tint;
uniform vec4 look;
uniform bool waves;
// Task 020 star classes (mode 1). mode 0 is the CPU parity port.
uniform int mode;
uniform bool shaped;
uniform vec3 shape;
uniform float gd[33];
uniform float kelvin;
uniform vec4 gran;
uniform float spots;
uniform vec4 flare;
uniform float flareSize;
uniform vec4 pulse;
// Task 021 quality tier: 2 high (task 020 output), 1 medium, 0 low. Lower
// tiers only drop texture taps and Worley neighbours (fine granule detail);
// shape, limb darkening, gravity darkening, colour, the large spots and
// flare timing never read it.
uniform int detail;
// Buffer size over on-screen size (1 at high): granule fading follows the
// star's size on screen, so a coarser buffer does not dim the granules.
uniform float scale;
out vec4 colour;
const float TAU=6.283185307179586,PI=3.141592653589793;
vec2 texel(vec3 q,float spin){
 float lon=abs(q.x)+abs(q.z)>0.?atan(q.x,q.z):0.;
 float u=fract(lon/TAU+.5+spin),v=asin(clamp(q.y,-1.,1.))/PI+.5;
 return vec2(u+.5/map.x,(v*(map.y-1.)+.5)/map.y);
}
vec4 blurred(vec3 q){
 vec2 st=texel(q,0.),d=1.5/map;
 return .25*(texture(field,st+d)+texture(field,st-d)+texture(field,st+vec2(d.x,-d.y))+texture(field,st+vec2(-d.x,d.y)));
}
// Pole-safe lookup of the baked map: near either pole, read a second copy
// of the map turned so that its own equator lies there. Texel density
// stays within 2.3x of the equator's everywhere (no polar pinch).
vec4 fieldAt(vec3 q){
 float w=smoothstep(.72,.9,abs(q.y));
 if(detail<2){
  // Medium and low: one tap per copy instead of the four-tap blur.
  vec4 a=w<1.?texture(field,texel(q,0.)):vec4(0.);
  return w>0.?mix(a,texture(field,texel(vec3(q.x,q.z,-q.y),0.)),w):a;
 }
 vec4 a=w<1.?blurred(q):vec4(0.);
 return w>0.?mix(a,blurred(vec3(q.x,q.z,-q.y)),w):a;
}
uvec3 pcg3d(uvec3 v){
 v=v*1664525u+1013904223u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 v^=v>>16u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 return v;
}
// Worley cells in 3D on the unit sphere: (F1, F2, cell id).
// The low tier searches the 2x2x2 cells nearest the point instead of 3x3x3
// (feature points are jittered within .1-.9 of a cell, so F1 is almost
// always among them; F2 is approximate).
vec3 cells(vec3 p){
 vec3 i=floor(p),f=p-i;float d1=9.,d2=9.,id=0.;
 ivec3 lo=ivec3(-1),hi=ivec3(1);
 if(detail==0){lo=ivec3(step(.5,f))-1;hi=lo+1;}
 for(int z=lo.z;z<=hi.z;z++)for(int y=lo.y;y<=hi.y;y++)for(int x=lo.x;x<=hi.x;x++){
  vec3 g=vec3(x,y,z);uvec3 h=pcg3d(uvec3(ivec3(i+g)+4096));
  vec3 r=g+.1+.8*vec3(h&65535u)/65535.-f;float d=dot(r,r);
  if(d<d1){d2=d1;d1=d;id=float(h.x>>16u)/65535.;}else if(d<d2)d2=d;
 }
 return vec3(sqrt(d1),sqrt(d2),id);
}
float value(vec3 p){
 vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 float n[8];
 for(int k=0;k<8;k++){
  vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);
  n[k]=float(pcg3d(uvec3(ivec3(i+o)+4096)).x>>8u)/16777215.;
 }
 return mix(mix(mix(n[0],n[1],f.x),mix(n[2],n[3],f.x),f.y),mix(mix(n[4],n[5],f.x),mix(n[6],n[7],f.x),f.y),f.z);
}
vec3 kelvinRGB(float K){
 float T=clamp(K/100.,18.,300.);
 return vec3(T<=66.?255.:329.7*pow(T-60.,-.133),T<=66.?99.47*log(T)-161.12:288.1*pow(T-60.,-.0755),T>=66.?255.:138.52*log(T-10.)-305.);
}
float planckV(float T){return 1./(exp(26160./T)-1.);}
void main(){
 float x=gl_FragCoord.x*2./size-1.,y=1.-gl_FragCoord.y*2./size;
 vec3 c;float alpha;
 if(mode==0){
  // Line-by-line port of tours.js disk() for a stellar body. Pixel
  // (col,row) of the CPU mesh has its centre at (col+.5, size-row-.5).
  // The CPU's fixed gravity term for kap And is not ported (task 020).
  float r2=1.-x*x-y*y;
  if(r2<-2./size){colour=vec4(0.);return;}
  alpha=min(1.,.5+r2*size*.25);float z=sqrt(max(0.,r2));
  vec3 q=frame*vec3(x,y,z);
  vec2 st=texel(q,turn);
  vec4 s=texture(field,st);
  float grain=s.r,cyc=s.g*cycle.x+s.b*cycle.y;
  float darken=look.x,convection=look.y,warmth=look.z,limb=1.-z;
  if(waves){
   vec2 w=texture(wave,st).rg;
   float ripple=cyc+w.x*cycle.z+w.y*cycle.w;
   float contrast=ripple+.58*grain;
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
  return;
 }
 // Star classes. Ray-cast the drawn surface: a spheroid with the Roche
 // model's equatorial and polar radii (a sphere when not shaped), in units
 // of the catalog (volume-equivalent) radius. The buffer spans +-extent.
 float E=shape.z;vec3 ax=vec3(shape.x,shape.y,shape.x);
 vec3 D=frame*vec3(0.,0.,1.),P=frame*vec3(x*E,y*E,0.);
 vec3 ps=P/ax,ds=D/ax;
 float A=dot(ds,ds),B=dot(ps,ds),C=dot(ps,ps)-1.,disc=(B*B-A*C)/A;
 if(disc<-2.*E/size){colour=vec4(0.);return;}
 alpha=min(1.,.5+disc*size*.25/E);
 vec3 p=P+D*(-B+sqrt(max(0.,B*B-A*C)))/A;
 float mu=clamp(dot(normalize(p/(ax*ax)),D),0.,1.),limb=1.-mu;
 vec3 q=normalize(p);
 // Surface coordinates turning with the star (spin about the body pole).
 float cs=cos(turn*TAU),sn=sin(turn*TAU);
 vec3 qs=vec3(q.x*cs+q.z*sn,q.y,q.z*cs-q.x*sn);
 float darken=look.x,convection=look.y,warmth=look.z;
 // Gravity darkening: T(colatitude)/T_mean from the ELR model, V-band
 // surface brightness from Planck at 550 nm, colour from local Teff.
 float Tl=kelvin,gv=1.;vec3 hue=tint;
 if(shaped){
  float th=acos(clamp(abs(q.y),0.,1.))/(.5*PI)*32.;int i=int(min(th,31.));
  Tl=kelvin*mix(gd[i],gd[i+1],th-float(i));gv=planckV(Tl)/planckV(kelvin);hue=kelvinRGB(Tl);
 }
 float glow=1.+.12*flare.w;
 if(waves){
  vec2 st=texel(qs,0.);
  vec4 s=texture(field,st);vec2 w=texture(wave,st).rg;
  float ripple=s.g*cycle.x+s.b*cycle.y+w.x*cycle.z+w.y*cycle.w;
  if(pulse.x>0.){
   // Sectoral non-radial pattern (illustrative mode), period-scaled.
   float st2=1.-qs.y*qs.y,lon=atan(qs.x,qs.z);
   ripple+=pulse.x*pow(st2,.5*pulse.w)*cos(pulse.w*lon-TAU*pulse.y);
  }
  float contrast=ripple+.58*s.r;
  float l=(1.-(darken+.16*limb)*limb)*(1.+contrast);
  float light=(l-.45*max(0.,l-1.))*gv*glow,white=max(0.,contrast)*118.;
  if(shaped){
   // Clip luminance, not channels, so the hotter poles stay bluer than
   // the equator after tone mapping ("colours tone-mapped").
   vec3 hn=hue/max(hue.r,max(hue.g,hue.b));
   c=hn*255.*min(1.,.86*light)+white*vec3(1.,.78,.53);
  }else c=vec3(hue.r*light+white,hue.g*light+.78*white,hue.b*(.47+.53*light-.07*limb)+.53*white);
 }else{
  float grain=0.;
  if(gran.y>0.){
   // Granules sized by log g (cells across the diameter in gran.x),
   // evolving on the film clock; faded where a cell is under ~2 px.
   vec3 k=cells(qs*gran.x*.5);
   float lane=smoothstep(0.,.22,k.y-k.x);
   float g=lane*(1.15-k.x)*(.7+.3*cos(gran.z*.8+k.z*TAU))-.55;
   float fade=clamp((size/scale/(E*gran.x)-1.5)/3.,0.,1.);
   grain=gran.w*fieldAt(qs).r+gran.y*g*fade;
  }
  if(spots>0.){
   float n=.62*value(qs*2.3+7.)+.38*value(qs*4.7+3.);
   grain-=spots*smoothstep(.6,.7,n);
  }
  float activity=grain*convection;
  float l=(1.-(darken+.23*limb)*limb)*max(.06,1.+activity);
  float intensity=(l-.68*max(0.,l-.78))*glow,facula=max(0.,activity-.13)*(60.+185.*limb);
  float cool=max(0.,-activity-.08);
  c=vec3(hue.r*intensity+facula,
   hue.g*intensity*(1.-.085*limb-.21*cool-(.10+.1*limb)*warmth)+facula,
   max(13.,hue.b)*intensity*max(0.,1.-.23*limb-.39*cool-(.18+.18*limb)*warmth)+facula);
 }
 if(flare.w>0.){
  // Flare kernel fixed on the turning surface: hot, blue-white.
  float d=acos(clamp(dot(qs,flare.xyz),-1.,1.))/flareSize;
  c+=flare.w*exp(-d*d)*vec3(260.,250.,280.);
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
  for(const n of ['field','wave','frame','map','size','turn','cycle','tint','look','waves','mode','shaped','shape','gd','kelvin','gran','spots','flare','flareSize','pulse','detail','scale'])slot[n]=gl.getUniformLocation(program,n);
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
  report();
  return entry
 }
 function drop(key){
  const e=textures.get(key);textures.delete(key);
  if(!e||!gl)return;
  gl.deleteTexture(e.field);if(e.wave!==e.field)gl.deleteTexture(e.wave)
 }
 function release(){for(const key of [...textures.keys()])drop(key);report()}
 // Task 044: this cache's GPU bytes (RGBA16F 8 B/px, plus RG16F 4 B/px for waves) count against the map budget.
 function report(){
  if(typeof SolMaps==='undefined'||!SolMaps.external)return;
  let n=0;for(const e of textures.values())n+=e.map.width*e.map.height*(e.wave===e.field?8:12);
  SolMaps.external('star-gl',n)
 }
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
   waves:!!star.waves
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
 // ---- Task 020: star classes (pure functions, exposed for tests) ----
 const PI=Math.PI,deg=PI/180,{exp,log,log10,tan,acos,atan2,floor,pow}=Math;
 const SOLAR_V=436.8;// sqrt(G M☉ / R☉) in km/s
 // Espinosa Lara & Rieutord (2011, doi:10.1051/0004-6361/201117252),
 // ω = Ω/Ω_K with Ω_K = sqrt(GM/R_eq³), so ω = 1 at critical rotation.
 // Roche surface r̃(θ) = r/R_eq at colatitude θ (their Sect. 3).
 function rocheRadius(w,th){
  const s2=sin(th)**2,K=1/(w*w)+.5;let lo=1/(1+w*w/2),hi=1;
  for(let i=0;i<56;i++){const r=(lo+hi)/2;(1/(w*w*r)+.5*r*r*s2>K?lo=r:hi=r)}
  return (lo+hi)/2
 }
 // T_eff(θ) in units of (L/4πσR_eq²)^¼: their Eq. (25) with ϑ from Eq. (21),
 // and the pole and equator limits of their Eqs. (22) and (23).
 function elr(w,th){
  const r=rocheRadius(w,th),s2=sin(th)**2;
  const g=(1/r**4+w**4*r*r*s2-2*w*w*s2/r)**(1/8);
  let F;
  if(th<1e-7)F=exp(2/3*w*w*r**3);
  else if(abs(th-PI/2)<1e-7)F=(1-w*w*r**3)**(-2/3);
  else{
   const tau=w*w*r**3*cos(th)**3/3+cos(th)+log(tan(th/2));
   let lo=th,hi=PI/2;// cos ϑ + ln tan(ϑ/2) rises with ϑ; ϑ ≥ θ
   for(let i=0;i<60;i++){const v=(lo+hi)/2;(cos(v)+log(tan(v/2))<tau?lo=v:hi=v)}
   F=(tan((lo+hi)/2)/tan(th))**2
  }
  return g*F**.25
 }
 // Their closed form for T_eq/T_pole (Eq. 26), used to validate elr().
 const elrRatio=w=>sqrt(2/(2+w*w))*(1-w*w)**(1/12)*exp(-4/3*w*w/(2+w*w)**3);
 // ω from what each paper measured: Ω/Ω_crit (Roche, Ω_crit² = 8GM/27R_pol³),
 // R_eq/R_pol (pole of the Roche surface: R_eq/R_pol = 1 + ω²/2), or
 // v sin i with i, M and the catalog (volume-equivalent) radius.
 function omega(shape){
  if(shape.flattening)return sqrt(2*(shape.flattening-1));
  if(shape.omegaCrit){
   const a=4/27*shape.omegaCrit**2;let lo=1,hi=1.5;
   for(let i=0;i<60;i++){const r=(lo+hi)/2;(1/r+a*r*r>1?lo=r:hi=r)}
   return shape.omegaCrit*sqrt(8/27)*((lo+hi)/2)**1.5
  }
  // Rotation period with the radius gives the equatorial speed without
  // an inclination: v_eq = 2π R_eq / P (R☉ = 695,700 km, so 50.59 km/s
  // per R☉/day). Rejected when it would exceed critical rotation.
  if(shape.prot>0&&shape.ms&&shape.rs){
   const v=r=>50.59*shape.rs*r/shape.prot;let w=v(1)/(SOLAR_V*sqrt(shape.ms/shape.rs));
   for(let i=0;i<8&&w<.99;i++){const eq=roche(w).eq;w=v(eq)/(SOLAR_V*sqrt(shape.ms/(shape.rs*eq)))}
   if(w<.99)return w
  }
  if(shape.vsini&&shape.incl&&shape.ms&&shape.rs){
   const v=shape.vsini/sin(shape.incl*deg);let w=v/(SOLAR_V*sqrt(shape.ms/shape.rs));
   for(let i=0;i<8;i++)w=v/(SOLAR_V*sqrt(shape.ms/(shape.rs*roche(w).eq)));
   return w
  }
  return null
 }
 const rocheCache=new Map();
 // Shape and temperature table for ELR ω. Lengths in units of the
 // volume-equivalent radius R_v (the catalog radius). gd[k] = T/T_mean at
 // colatitude k·90°/32, where T_mean⁴ is the area mean of T⁴ (so the
 // catalog Teff keeps the star's luminosity for its radius).
 function roche(w){
  const key=w.toFixed(6);if(rocheCache.has(key))return rocheCache.get(key);
  const n=720,h=PI/2/n;let vol=0,area=0,flux=0;
  for(let k=0;k<n;k++){
   const th=(k+.5)*h,r=rocheRadius(w,th),dr=(rocheRadius(w,th+1e-5)-rocheRadius(w,th-1e-5))/2e-5;
   const dA=r*sin(th)*sqrt(r*r+dr*dr)*h;
   vol+=r**3*sin(th)*h;area+=dA;flux+=elr(w,th)**4*dA
  }
  const Rv=Math.cbrt(vol),mean=(flux/area)**.25;
  const gd=new Float32Array(33);for(let k=0;k<=32;k++)gd[k]=elr(w,k/32*PI/2)/mean;
  const out={omega:w,eq:1/Rv,pole:rocheRadius(w,0)/Rv,gd,pole2eq:elr(w,0)/elr(w,PI/2)};
  rocheCache.set(key,out);return out
 }
 // Projected minor/major axis ratio of the exact Roche surface seen at
 // inclination i (angle between pole and line of sight), for tests.
 function projected(w,incl){
  const ci=cos(incl*deg),si=sin(incl*deg);let ymax=0,xmax=0;
  for(let a=0;a<=360;a++)for(let b=0;b<180;b++){
   const th=(a+.5)*PI/360,ph=b*tau/180,r=rocheRadius(w,th);
   const X=r*sin(th)*cos(ph),Y=r*cos(th),Z=r*sin(th)*sin(ph);
   xmax=max(xmax,abs(X));ymax=max(ymax,abs(Y*si-Z*ci))
  }
  return ymax/xmax
 }
 const planckV=T=>1/(exp(26160/T)-1);
 // Number of granules across the stellar diameter. Cell size scales with
 // the pressure scale height H ∝ T/g (Schwarzschild 1975, doi:10.1086/153313;
 // Mathur et al. 2011, arXiv:1109.1194), calibrated to the Sun (a granule
 // is about 1/1400 of the solar diameter): N = 1400 (R/R☉)(g/g☉)(T☉/T).
 // Shown at true count up to 24 cells; above that compressed so dwarf
 // granules stay visible (the enlargement is reported).
 function granulation(logg,rs,temp){
  if(logg==null||!(rs>0)||!(temp>0))return {cells:null,shown:60,factor:null};
  const cells=1400*rs*10**(logg-4.438)*5772/temp;
  const shown=cells<=24?max(3,cells):24*(cells/24)**.4;
  return {cells,shown,factor:cells/shown}
 }
 // Film clock for flares: one unit of the star clock (the t passed to
 // disk) stands for four hours, the same for every star, so relative
 // rates between stars are the measured ones. Times and places of single
 // flares are drawn deterministically from the rate: a pure function of
 // (name, t), repeatable under seek and export.
 const DAYS_PER_UNIT=1/6;
 function mix32(a){a=Math.imul(a^a>>>16,0x45d9f3b);a=Math.imul(a^a>>>16,0x45d9f3b);return (a^a>>>16)>>>0}
 function seedOf(name){let h=2166136261;for(const ch of String(name))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0}
 function flareAt(name,info,t,still){
  if(!info)return null;
  const perUnit=info.count/info.days*DAYS_PER_UNIT,slot=.25/perUnit,seed=seedOf(name);
  const draw=(k,i)=>mix32(seed^mix32(k*8+i))/4294967296;
  const life=E=>.5*(E/info.emin)**.25;// decay time, clock units (illustrative)
  const shape=(k,start)=>{
   const u=draw(k,2),b=1-info.alpha;
   const E=info.emin*(1-u*(1-(info.emax/info.emin)**b))**(1/b);
   const lat=Math.asin(.9*(2*draw(k,3)-1)),lon=tau*draw(k,4);
   return {start,energy:E,amp:clamp(.3+.23*log10(E/info.emin),0,1),life:life(E),
    dir:[cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon)]}
  };
  if(still){
   // Reduced motion: one representative flare frozen just after its peak.
   const f=shape(0,0);f.energy=info.emin*10;f.amp=.53;f.life=life(f.energy);f.dir=[.35,.25,.9];
   return {...f,age:.3*f.life,light:f.amp*exp(-.3)}
  }
  const k0=floor(t/slot),back=ceil(9*life(info.emax)/slot)+1;let best=null;
  for(let k=k0;k>=k0-back;k--){
   if(draw(k,0)>=.25)continue;
   const start=(k+draw(k,1))*slot;if(start>t)continue;
   const f=shape(k,start),age=t-start,rise=.06*f.life;
   const light=f.amp*ramp(age/rise)*exp(-max(0,age-rise)/f.life);
   if(light>.004&&(!best||light>best.light))best={...f,age,light}
  }
  return best
 }
 // Every class decision for one body: a pure function of the body and
 // StellarClass, cached by name and the inputs it reads.
 const featureCache=new Map();
 function features(body){
  if(!body||typeof StellarClass==='undefined')return null;
  const kind=StellarClass.of(body),name=body.name||'';
  // Measured inputs (task 021): HostParams values ahead of the catalog and
  // the class tables. StellarClass already prefers the parameter log g.
  const par=typeof StellarClass.params==='function'?StellarClass.params(name):null;
  const has=x=>Number.isFinite(x)&&x>0;
  const pick=(v,alt,from)=>has(v)?{v,from:'parameters'}:has(alt)?{v:alt,from}:null;
  const inputs={teff:pick(par?.teff,kind.temp,'catalog'),rs:pick(par?.rs,body.rs,'catalog'),
   logg:kind.logg!=null?{v:kind.logg,from:kind.basis.includes('log g (parameters)')?'parameters':'catalog M and R'}:null,
   ms:pick(par?.ms,body.ms,'catalog'),vsini:pick(par?.vsini,null),prot:pick(par?.prot,null)};
  const temp=inputs.teff?inputs.teff.v:kind.temp,rs=inputs.rs?.v;
  const key=[name,kind.temp,kind.logg,body.rs,par?.teff,par?.rs,par?.ms,par?.vsini,par?.prot].join('|');
  if(featureCache.has(key))return featureCache.get(key);
  const out={kind:kind.kind,regime:kind.regime,temp,inputs,notes:[]};
  const rapid=StellarClass.RAPID[name],puls=StellarClass.PULSATORS[name],active=StellarClass.ACTIVE[name];
  const doi=d=>'https://doi.org/'+d;
  if(rapid?.shape){
   // A shape measured as Ω/Ω_crit or R_eq/R_pol is the paper's own result
   // and is kept. A v sin i shape takes HostParams M, R and v sin i, and a
   // measured rotation period replaces v sin i / sin i (no table
   // inclination needed). i★ comes from StellarClass.INCLINATION; λ from HostParams via the caller's frame.
   const s0=rapid.shape,sh={...s0},used=[];
   if(s0.vsini){
    if(inputs.ms?.from==='parameters'){sh.ms=inputs.ms.v;used.push('M '+fmt3(sh.ms)+' M☉')}
    if(inputs.rs?.from==='parameters'){sh.rs=inputs.rs.v;used.push('R '+fmt3(sh.rs)+' R☉')}
    // A period faster than critical (wrong period, or a spot alias) is
    // rejected and v sin i is used instead.
    if(inputs.prot&&omega({...sh,prot:inputs.prot.v,vsini:0})!=null){sh.prot=inputs.prot.v;sh.vsini=0;used.push('P_rot '+fmt3(sh.prot)+' d')}
    else if(inputs.vsini){sh.vsini=inputs.vsini.v;used.push('v sin i '+fmt3(sh.vsini)+' km/s')}
   }
   const w=omega(sh),R=roche(w);
   out.omegaFrom=sh.prot?'rotation period (parameters)':s0.vsini?(inputs.vsini?'v sin i (parameters)':'v sin i ('+rapid.cite+')'):rapid.cite;
   if(used.length)out.notes.push({effect:'Measured rotation inputs',evidence:'observed',credit:'NASA Exoplanet Archive',source:'https://exoplanetarchive.ipac.caltech.edu/',
    text:'ω = '+w.toFixed(3)+' from '+used.join(', ')+' (host parameters, see Measured values); inclination '+s0.incl+'° from '+rapid.cite+'.'});
   // Drawn as the spheroid through the Roche model's equator and poles.
   // The Roche surface lies slightly inside it at mid-latitudes, so the
   // silhouette at the measured inclination differs by < 1 % (tested).
   const incl=rapid.shape.incl,ratio=projected(w,incl),axis=R.pole;
   out.shape={...R,axis,incl,projected:ratio,
    vRatio:planckV(temp*R.gd[0])/planckV(temp*R.gd[32]),teRatio:R.gd[32]/R.gd[0]};
   out.notes.push({effect:'Roche shape and gravity darkening',evidence:'observed',credit:rapid.cite,source:doi(rapid.doi),
    text:'Shape and pole-to-equator temperature from the Roche model and Espinosa Lara & Rieutord (2011) at '+rapid.shape.basis+'. Drawn about the catalog radius as the volume-equivalent radius; the light curve keeps the sphere. The pole is drawn on the same axis as the CPU view: archive λ on the sky where measured, and the measured i★ = '+rapid.shape.incl+'° ('+(StellarClass.inclination?.(name)?.cite||rapid.cite)+') toward us (task 029). Colours tone-mapped.'})
  }else if(rapid){
   out.notes.push({effect:'Gravity darkening',evidence:'observed',credit:rapid.cite,source:doi(rapid.doi),
    text:'Gravity darkening is measured in this star’s transit, but its rotation rate and inclination are not wired in, so the GPU view draws a round star without it.'})
  }
  if(kind.regime==='convective'){
   const g=granulation(kind.logg,rs,temp);
   out.granulation=g;
   out.notes.push({effect:'Granule size from surface gravity',evidence:g.cells?'inferred':'illustrative',credit:'Schwarzschild 1975',source:doi('10.1086/153313'),
    text:g.cells?'About '+fmt(g.cells)+' granules would span the disk (scale ∝ T/g from log g '+kind.logg.toFixed(2)+' ('+inputs.logg.from+'), R '+fmt3(rs)+' R☉ ('+inputs.rs.from+'), Teff '+Math.round(temp)+' K ('+inputs.teff.from+')); '+(g.factor>1.05?'drawn '+fmt(g.shown)+' across, enlarged '+fmt(g.factor)+'×.':'drawn at that count.'):'Surface gravity unknown: granule size illustrative.'})
  }
  // Tasks 029/033: spot coverage, measured or class default (activity.js), labelled.
  if(typeof Activity!=='undefined')out.notes.push(...Activity.notes(body));   // task 033: spots, faculae, loops, field model
  if(active?.flares){
   const fl=active.flares;
   out.flares=fl;out.spots=1;
   out.notes.push({effect:'Flares at the measured rate',evidence:'observed',credit:fl.cite,source:doi(active.doi),
    text:'Flares follow '+fl.basis+' ('+fl.cite+'), energies drawn from dN/dE ∝ E^−'+fl.alpha+'. Shown sped up: one star-clock second stands for four hours. Times, places and brightness are illustrative; large spots are illustrative.'})
  }
  if(puls){
   if(puls.period){
    const amp=.05,real=1-10**(-.4*puls.mmag/1000);
    out.pulse={period:puls.period,amp,ell:4,factor:amp/real};
    out.notes.push({effect:puls.type+' pulsation',evidence:'observed',credit:puls.periodCite,source:doi(puls.periodDoi),
     text:'Pattern illustrative, period from '+puls.periodCite+' ('+fmt(puls.period*60)+' min, about '+puls.mmag+' mmag). Brightened about '+fmt(amp/real)+'× and slowed.'})
   }else out.notes.push({effect:puls.type+' pulsation',evidence:'observed',credit:puls.cite,source:doi(puls.doi),
    text:'Observed pulsator. Pattern illustrative; no period is wired in for this star.'})
  }
  if(kind.compact)out.notes.push({effect:kind.kind==='white-dwarf'?'White dwarf':'Hot subdwarf',evidence:'inferred',credit:kind.source.label,source:kind.source.url,
   text:'A smooth, limb-darkened disk with no granulation. Earth-sized or smaller: not to scale at system view.'});
  featureCache.set(key,out);return out
 }
 const fmt3=x=>String(Number(x.toPrecision(3)));
 const fmt=x=>x>=100?String(Math.round(x/10)*10):x>=10?String(Math.round(x)):x.toFixed(1);
 function caption(body){
  const f=features(body);if(!f)return '';
  if(f.shape)return 'GPU · Roche shape, ELR gravity darkening at measured ω, i · light curve keeps the sphere';
  if(f.flares)return 'GPU · Flares at '+f.flares.cite+' rate, sped up · times illustrative';
  if(f.pulse)return 'GPU · Pattern illustrative, period from '+f.notes.find(n=>/pulsation/.test(n.effect)).credit;
  if(f.regime==='compact')return 'GPU · Smooth limb-darkened disk · not to scale';
  if(f.granulation?.cells)return 'GPU · Granule size from log g'+(f.granulation.factor>1.05?' · enlarged '+fmt(f.granulation.factor)+'×':'');
  return ''
 }
 // Texel density of the pole-safe field lookup relative to the equator
 // (JS copy of fieldAt's weights): bounded, unlike the bare equirect map.
 function density(q){
  const w=ramp((abs(q[1])-.72)/.18);
  return (1-w)/sqrt(max(1e-12,1-q[1]*q[1]))+w/sqrt(max(1e-12,1-q[2]*q[2]))
 }
 // Uniforms for mode 1, derived from features(). Exposed for tests.
 function classes(o){
  const f=features(o.body)||{},t=o.t||0,still=!!o.still;
  // Teff: HostParams ahead of the catalog (features), else the caller's.
  const temp=f.temp||o.temp||5600,shape=f.shape;
  const u={shaped:!!shape,shape:shape?[shape.eq,shape.axis,shape.eq]:[1,1,1],gd:shape?shape.gd:new Float32Array(33).fill(1),
   // The pole is the caller's frame (task 026: one λ source, HostParams via tours.js spinOf).
   frame:o.frame,kelvin:temp,
   gran:[0,0,0,0],spots:0,flare:[0,0,0,0],flareSize:.12,pulse:[0,0,0,0],extent:shape?shape.eq:1};
  if(f.regime==='convective'&&f.granulation){u.gran=[f.granulation.shown,.32,still?0:t,.55]}
  if(f.spots)u.spots=.45;
  const fl=f.flares&&flareAt(o.body.name,f.flares,t,still);
  if(fl)u.flare=[...fl.dir,fl.light],u.flareSize=.07+.05*fl.amp;
  if(f.pulse)u.pulse=[f.pulse.amp,still?.25:((t/4)%1+1)%1,0,f.pulse.ell];
  return u
 }
 // ---- Task 021: quality tiers ----
 // Frame-time governor, a pure state machine fed (interval ms, disk
 // diameter in device px) once per drawn frame; exposed for tests. Frame
 // time is the interval between frames that draw a star (the whole frame,
 // not only this shader: no GPU readback, which would stall). Rules:
 //  - disks under SMALL px always draw high (few fragments, and a coarser
 //    buffer would show); hysteresis band SMALL_IN..SMALL_OUT.
 //  - step down one tier when the rolling mean exceeds budget*1.15;
 //  - step up only when the mean, scaled by the higher tier's extra
 //    fragments, would still fit in budget*.8 (so a step up never lands
 //    straight back over budget);
 //  - at least WARM samples after any change before the next decision.
 // Gaps over 250 ms (paused tab, seek) are ignored.
 const BUDGET=1000/45,SMALL_IN=144,SMALL_OUT=176,WARM=90;
 function governor(o={}){
  const budget=o.budget||BUDGET;
  let tier=2,mean=0,n=0,small=true;
  return {
   step(dt,px){
    if(small?px>SMALL_OUT:px<SMALL_IN)small=!small;
    if(dt>0&&dt<250){mean=n?mean+(dt-mean)/Math.min(n+1,30):dt;n++}
    if(n>=WARM){
     const up=tier<2&&mean*(TIERS[ORDER[tier+1]].scale/TIERS[ORDER[tier]].scale)**2<budget*.8;
     if(mean>budget*1.15&&tier>0){tier--;n=0}
     else if(up){tier++;n=0}
    }
    return small?'high':ORDER[tier]
   },
   get state(){return {tier:ORDER[tier],mean,samples:n,small}}
  }
 }
 const live=governor();
 let lastFrame=0,lastTier='high';
 // Task 026: Studio holds film quality explicitly for its lifetime
 // (StarGL.film(true) on enter, film(false) on exit) instead of StarGL
 // guessing from #studio being visible. While held, every preview and export
 // frame draws at high and the governor is not fed, so a film repeats exactly;
 // on release the governor resumes from the state it had before.
 let filming=false;
 function film(on){
  on=!!on;if(on===filming)return filming;
  filming=on;lastFrame=0;return filming
 }
 function tierFor(o,px){
  if(o.quality in TIERS)return o.quality;
  if(filming)return 'high';
  if(forced)return forced;
  if(o.size>0)return 'high';
  let dt=0;
  try{
   const now=performance.now();
   // Two stars in one frame (binaries) count once.
   if(now-lastFrame>4){dt=lastFrame?now-lastFrame:0;lastFrame=now}
   else return lastTier
  }catch{}
  return lastTier=live.step(dt,px)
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
   const plain=!!o.plain||!o.body,k=plain?null:classes(o),extent=k?k.extent:1;
   // The parity port (mode 0) is always drawn at high.
   const px=o.size>0?o.size:pixels(o.radius*extent,o.context),tier=plain?'high':tierFor(o,px),q=TIERS[tier];
   const size=o.size>0?clamp(Math.round(o.size*q.scale),SMALLEST,LARGEST):bucket(px*q.scale);
   lastDraw=tier;
   if(canvas.width!==size){canvas.width=canvas.height=size}
   const entry=upload(o.key,map),u=uniforms(k?{...o,temp:k.kelvin}:o);
   // The caller draws the buffer over ±radius·starExtent.
   canvas.starExtent=extent;
   gl.viewport(0,0,size,size);
   gl.useProgram(program);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.field);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,entry.wave);
   gl.uniformMatrix3fv(slot.frame,false,k?k.frame:o.frame);
   gl.uniform1i(slot.mode,k?1:0);
   if(k){
    gl.uniform1i(slot.shaped,k.shaped?1:0);gl.uniform3fv(slot.shape,[k.shape[0],k.shape[1],extent]);
    gl.uniform1fv(slot.gd,k.gd);gl.uniform1f(slot.kelvin,k.kelvin);gl.uniform4fv(slot.gran,k.gran);
    gl.uniform1f(slot.spots,k.spots);gl.uniform4fv(slot.flare,k.flare);gl.uniform1f(slot.flareSize,k.flareSize);gl.uniform4fv(slot.pulse,k.pulse);
    gl.uniform1i(slot.detail,q.detail);gl.uniform1f(slot.scale,q.scale)
   }
   gl.uniform2f(slot.map,map.width,map.height);
   gl.uniform1f(slot.size,size);gl.uniform1f(slot.turn,u.turn);
   gl.uniform4fv(slot.cycle,u.cycle);gl.uniform3fv(slot.tint,u.tint);gl.uniform4fv(slot.look,u.look);
   gl.uniform1i(slot.waves,u.waves?1:0);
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
  status:()=>({state,reason,textures:textures.size,size:canvas?.width||0,tier:lastDraw,forced,film:filming,governor:live.state}),
  disk,pixels,bucket,uniforms,uv,release,shared,
  features,classes,caption,notes:b=>features(b)?.notes||[],roche,rocheRadius,elr,elrRatio,omega,projected,granulation,flareAt,density,planckV,
  governor,TIERS,film,filming:()=>filming,inputs:b=>features(b)?.inputs||null
 }
})();
