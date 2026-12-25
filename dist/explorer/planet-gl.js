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
// Part B (task 015), all zero on the parity path. thermal: mode (1 hot
// Jupiter, 2 rocky world with a measured hot spot), day and night
// temperature (K), ultra-hot flag. shape: on, semi-axes along the columns
// of axes (toward the star, spin pole, east). extent: tile half-width in
// units of the catalog radius.
uniform vec4 thermal,shape;
uniform vec3 hotspot;
uniform mat3 axes;
// frame: view to body (task 032, tours.js planetFrame; identity = screen pole).
uniform mat3 frame;
uniform float extent;
out vec4 colour;
const float TAU=6.283185307179586,PI=3.141592653589793;
float ramp(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
float direct(float mu,float width){
 if(mu>=width)return mu;
 if(mu<=-width)return 0.;
 float x=mu/width,a=1.+x,b=1.-x*x;
 return width*(.25*a*a-.0377934092*b*b);
}
// The Kelvin-to-RGB fit used for stellar colour in tours.js and star-gl.js.
vec3 kelvin(float K){
 float T=clamp(K/100.,10.,300.);
 return clamp(vec3(T<=66.?255.:329.7*pow(T-60.,-.133),T<=66.?99.47*log(T)-161.12:288.1*pow(T-60.,-.0755),T>=66.?255.:T<=19.?0.:138.52*log(T-10.)-305.),0.,255.);
}
float F(int i,int j){return texelFetch(field,ivec2(i,j),0).r;}
vec2 A(int i,int j){return texelFetch(art,ivec2(i,j),0).rg*255.;}
void main(){
 float x=gl_FragCoord.x*2./size-1.,y=1.-gl_FragCoord.y*2./size;
 float r2=1.-x*x-y*y;
 if(shape.x==0.&&r2<-2./size){colour=vec4(0.);return;}
 float alpha=min(1.,.5+r2*size*.25),z=sqrt(max(0.,r2));
 vec3 at=vec3(x,y,z);
 if(shape.x>0.){
  // Orthographic ray against a triaxial ellipsoid: the silhouette, the
  // surface normal for lighting and the surface direction for the maps.
  x*=extent;y*=extent;
  vec3 A=shape.yzw,al=vec3(dot(vec2(x,y),axes[0].xy),dot(vec2(x,y),axes[1].xy),dot(vec2(x,y),axes[2].xy))/A;
  vec3 be=vec3(axes[0].z,axes[1].z,axes[2].z)/A;
  float qa=dot(be,be),qb=dot(al,be),disc=qb*qb-qa*(dot(al,al)-1.);
  r2=disc/qa;
  if(r2<-2.*extent/size){colour=vec4(0.);return;}
  alpha=min(1.,.5+r2*size*.25/extent);
  float depth=(-qb+sqrt(max(0.,disc)))/qa;
  at=normalize(vec3(x,y,depth));
  vec3 n=normalize(axes*((al+be*depth)/A));
  x=n.x;y=n.y;z=max(0.,n.z);
 }
 int w=map.x,h=map.y;
 vec3 bd=frame*at,P=vec3(frame[0].y,frame[1].y,frame[2].y),N=vec3(x,y,z);
 float lon=atan(bd.x,bd.z)/TAU+.5,lat=asin(clamp(bd.y,-1.,1.))/PI+.5,sec=1./sqrt(max(1e-6,1.-bd.y*bd.y));
 // py: sine of the latitude at the lit normal; ex: light along pole x normal.
 float py=dot(P,N),ex=dot(light,cross(P,N)),pl=dot(light,P);
 // Angle from the hot spot (the substellar point shifted east).
 float spot=x*hotspot.x+y*hotspot.y+z*hotspot.z;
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
  float east=ex*sec,south=(pl-py*incidence)*sec;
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
   float rise=ex*mix(v1-v0,v3-v2,fy)*min(2.,sec)+(pl-py*incidence)*(bottom-top);
   float shade=min(.37,max(0.,rise)*sec*(.0018+.0016*fluff)/(.38+lit+.6*width));
   float haze=line*(.14+.105*accent);
   // Ultra-hot: a dissociated, cloud-free dayside (inferred).
   float clear=thermal.w>0.?ramp((spot+.1)*1.6):0.;
   haze*=1.-.85*clear;
   float air=limb*limb*(.22+.78*limb*limb);
   float rim=rimPower*air*ramp((incidence+penumbra)/(penumbra+.09));
   float cloud=ramp((grain+.15)*3.15);
   float amount=(1.-.43*heat)*sqrt(lit)*max(.16,.96+grain*.86+haze)*(1.-.3*air)*(1.-shade);
   float glint=(haze*105.+cloud*21.)*amount;
   float glow=boost*heat*(.12+white*.14+.77*ramp((incidence+.24)*.92))*(.82+grain*.67)*(.68+.32*z);
   float tone=mix(.16+.73*hue+.12*cloud,.5,.8*clear);
   vec3 heat3=vec3(206.,64.+114.*white,15.+119.*white)*glow;
   if(thermal.x==1.){
    // Hot Jupiter: emission follows the hot spot, not the substellar
    // point, between the day and night temperatures (false colour).
    float T=mix(thermal.z,thermal.y,ramp((spot+.24)*.92));
    float gain=.15+.85*ramp((thermal.y-900.)/3000.);
    heat3=235.*gain*(.12+.88*pow(T/thermal.y,4.))*kelvin(T)/255.*(.82+grain*.67)*(.68+.32*z);
    // Ultra-hot: condensate clouds at the night-side limb (inferred).
    if(thermal.w>0.)heat3+=sun*62.*(1.-clear)*air*ramp((incidence+.35)*3.)*(1.-ramp(incidence*4.))*(.6+.4*cloud);
   }
   c=vec3(1.+sun.r*(mix(low.r,high.r,tone)*amount+glint*.85+(.45+.55*hot)*rim),
    1.+sun.g*(mix(low.g,high.g,tone)*amount+glint+(.74-.08*hot)*rim),
    2.+sun.b*(mix(low.b,high.b,tone)*amount+glint*1.33+(1.-.57*hot)*rim))+heat3;
  }else{
   float frost=row.z;
   float east=ex*sec,south=(pl-py*incidence)*sec;
   float du=mix(d-a,f-e,fy)*min(2.,sec),dv=mix(e-a,f-d,fx);
   float slope=1.74*(east*du+south*dv);
   float rel=(.11*lit+.89*direct(incidence-slope,width))*ramp(lit*36.);
   float amount=(1.-.62*heat)*sqrt(rel)*max(.28,.94+grain*.95);
   float basin=ramp(.34+grain*1.34+hue*.35);
   float weight=.16+.42*hue+.42*basin;
   float cap=frost*ramp((abs(py)+.21*grain+.22*hue-.64)*4.1);
   float ice=cap*.71+frost*.29*line;
   // A measured hot-spot offset moves the hottest terrain east.
   float day=ramp(((thermal.x==2.?spot:incidence)+.15)*1.15);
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
  for(const n of ['field','art','map','mode','size','light','clock','row','low','high','sun','style','extra','thermal','shape','hotspot','axes','extent','frame'])slot[n]=gl.getUniformLocation(program,n);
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
  report();
  return entry
 }
 function drop(key){
  const e=textures.get(key);textures.delete(key);
  if(!e||!gl)return;
  gl.deleteTexture(e.field);gl.deleteTexture(e.art)
 }
 function release(){for(const key of [...textures.keys()])drop(key);report()}
 // Task 044: this cache's GPU bytes (R32F 4 B/px plus RG8 2 B/px) count against the map budget.
 function report(){
  if(typeof SolMaps==='undefined'||!SolMaps.external)return;
  let n=0;for(const e of textures.values())n+=e.map.width*e.map.height*6;
  SolMaps.external('planet-gl',n)
 }
 // Per-frame constants, derived exactly as planet-art.js paint() and the
 // plain branch of tours.js disk() derive them. Exposed for tests.
 function uniforms(o){
  const u=parity(o),f=o.parity?null:features(o.body);
  u.frame=o.frame||[1,0,0,0,1,0,0,0,1];
  return f?geometry(u,f):Object.assign(u,{hotspot:u.light,thermal:[0,0,0,0],shape:[0,1,1,1],axes:[1,0,0,0,1,0,0,0,1],extent:1})
 }
 function parity(o){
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
 // ---- Part B: what is known about the planet, GPU path only ----
 // Thresholds from docs/design/taxonomy-rules.json (planet.hj, planet.uhj,
 // planet.tidal) on catalog fields; a missing field never triggers a rule.
 // Measured values carry their source; everything else is labelled.
 const doi=id=>'https://doi.org/'+id;
 const MEASURED={
  // Spitzer 8 micron phase curve: hot spot 16 +- 6 deg east of the
  // substellar point, brightness temperatures ~1212 K (day), ~973 K (night).
  'HD 189733 b':{offset:16,day:1212,night:973,credit:'Knutson et al. 2007',source:doi('10.1038/nature05782')},
  // Spitzer 4.5 micron phase curve: hot spot 41 +- 12 deg east.
  '55 Cnc e':{offset:41,credit:'Demory et al. 2016',source:doi('10.1038/nature17169')}
 };
 // WASP-12 b: tidal Love number h2 = 1.55 (+0.45/-0.49), 3.2 sigma, from
 // CHEOPS, TESS and Spitzer phase curves (Akinsanmi et al. 2024).
 const LOVE={'WASP-12 b':{h2:1.55,credit:'Akinsanmi et al. 2024',source:doi('10.1051/0004-6361/202348502')}};
 const known=new WeakMap();
 function features(p){
  if(!p||typeof p!=='object')return null;
  if(known.has(p))return known.get(p);
  const f={notes:[]},m=MEASURED[p.name];
  if(p.r>=8&&p.temp>=1000){
   // Energy balance with zero Bond albedo and a redistribution efficiency
   // chosen for the illustration (Cowan & Agol 2011, eq. 4-5):
   // T_day = T0 (2/3 - 5e/12)^1/4, T_night = T0 (e/4)^1/4, T0 = sqrt(2) T_eq.
   const ultra=p.temp>=2000,e=ultra?.1:.3,T0=Math.SQRT2*p.temp;
   f.hot={ultra,offset:m?.offset??30,day:m?.day||T0*(2/3-5*e/12)**.25,night:m?.night||T0*(e/4)**.25,measured:!!m?.day};
   f.notes.push(m?{effect:'Hot spot '+m.offset+'° east of the substellar point; day '+m.day+' K, night '+m.night+' K (8 µm brightness temperatures)',evidence:'observed',credit:m.credit,source:m.source}:
    {effect:'Hot spot drawn 30° east of the substellar point; day and night temperatures from energy balance with assumed heat redistribution',evidence:'illustrative',credit:'Showman & Guillot 2002; Cowan & Agol 2011',source:doi('10.1088/0004-637X/729/1/54')});
   f.notes.push({effect:'Tidally locked; infrared glow in false colour, night side lifted for visibility',evidence:'inferred'});
   if(ultra)f.notes.push({effect:'Cloud-free, dissociated dayside and clouds at the night-side limb, as models predict for ultra-hot Jupiters; not mapped for this planet',evidence:'inferred',credit:'Parmentier et al. 2018',source:'https://arxiv.org/abs/1805.00096'})
  }else if(m&&p.r<2){
   f.rockSpot=m.offset;
   f.notes.push({effect:'Hottest terrain drawn '+m.offset+'° east of the substellar point, as measured; the glowing surface is imagined',evidence:'observed',credit:m.credit,source:m.source})
  }
  // Roche-lobe filling (Eggleton 1983) for giants with a measured mass.
  if(p.r>=8&&p.via==='Mass'&&!p.estimated&&p.mass>0&&p.ms>0&&p.a>0){
   const q=p.mass*3.003e-6/p.ms,q3=q**(2/3),R=p.a*23455;
   const fill=p.r/(R*.49*q3/(.6*q3+Math.log(1+Math.cbrt(q))));
   if(fill>=.6){
    // First-order equilibrium tide plus synchronous rotation: radial
    // displacement h2*Q*R*(7/6 toward the star, -1/3 along the orbit,
    // -5/6 at the pole), Q = (M_star/M_planet)(R/a)^3. Scaled so the volume
    // equals the catalog sphere. True elongation, not exaggerated.
    const love=LOVE[p.name],h2=love?.h2??1.5,Q=(p.ms/(p.mass*3.003e-6))*(p.r/R)**3,k=h2*Q;
    const raw=[1+7/6*k,1-5/6*k,1-k/3],scale=Math.cbrt(raw[0]*raw[1]*raw[2]);
    f.shape={fill,h2,axes:raw.map(a=>a/scale)};
    const pct=a=>(a>=1?'+':'−')+Math.abs(Math.round((a-1)*100))+'%';
    f.notes.push({effect:'Tidally stretched toward the star ('+pct(f.shape.axes[0])+' toward the star, '+pct(f.shape.axes[2])+' along the orbit, '+pct(f.shape.axes[1])+' at the poles; volume of the catalog sphere). The transit chart and light curve keep the catalog sphere',
     evidence:love?'observed':'inferred',credit:love?love.credit+' (3.2σ)':'Roche-lobe filling '+fill.toFixed(2)+' (Eggleton 1983); h2 = 1.5 assumed',source:love?love.source:doi('10.1086/160960')})
   }
  }
  known.set(p,f);return f
 }
 // The tile's half-width in catalog radii (1 for a sphere).
 const extentOf=f=>f?.shape?f.shape.axes[0]:1;
 const normal=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // Spin pole, east and hot spot in view coordinates (x right, y down, z to
 // the viewer). The CPU maps spin about body -Y (screen up without a frame)
 // with the near side moving left; prograde, synchronous rotation shares
 // that sense, so east is pole x star. The hot spot is the star direction
 // turned east. With a frame (task 032) the pole is -(body +Y), the orbit
 // normal under the camera, made exactly perpendicular to the star.
 function geometry(u,f){
  const L=u.light,F=u.frame,up=F?[-F[1],-F[4],-F[7]]:[0,-1,0],k=up[0]*L[0]+up[1]*L[1]+up[2]*L[2];
  let pole=up.map((v,i)=>v-k*L[i]);
  if(Math.hypot(...pole)<1e-6)pole=[1,0,0];
  pole=normal(pole);
  const east=normal(cross(pole,L)),d=(f.hot?f.hot.offset:f.rockSpot||0)*Math.PI/180;
  u.hotspot=L.map((x,i)=>x*cos(d)+east[i]*sin(d));
  u.thermal=f.hot?[1,f.hot.day,f.hot.night,f.hot.ultra?1:0]:f.rockSpot?[2,0,0,0]:[0,0,0,0];
  if(f.shape){
   const a=f.shape.axes;
   u.shape=[1,a[0],a[1],a[2]];u.axes=[...L,...pole,...east];u.extent=a[0]
  }else{u.shape=[0,1,1,1];u.axes=[1,0,0,0,1,0,0,0,1];u.extent=1}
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
   const u=uniforms(o);
   const size=o.size>0?Math.round(o.size):bucket(pixels(o.radius*u.extent,o.context));
   if(canvas.width!==size){canvas.width=canvas.height=size}
   const entry=upload(o.key,map);
   gl.viewport(0,0,size,size);
   gl.useProgram(program);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,entry.field);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,entry.art);
   gl.uniform2i(slot.map,map.width,map.height);gl.uniform1i(slot.mode,u.mode);gl.uniform1f(slot.size,size);
   gl.uniform3fv(slot.light,u.light);gl.uniform4fv(slot.clock,u.clock);gl.uniform4fv(slot.row,u.row);
   gl.uniform3fv(slot.low,u.low);gl.uniform3fv(slot.high,u.high);gl.uniform3fv(slot.sun,u.sun);
   gl.uniform4fv(slot.style,u.style);gl.uniform4fv(slot.extra,u.extra);
   gl.uniform4fv(slot.thermal,u.thermal);gl.uniform4fv(slot.shape,u.shape);gl.uniform3fv(slot.hotspot,u.hotspot);
   gl.uniformMatrix3fv(slot.axes,false,u.axes);gl.uniform1f(slot.extent,u.extent);
   gl.uniformMatrix3fv(slot.frame,false,u.frame);
   // tours.js world() draws the tile at this many catalog radii.
   canvas.planetExtent=u.extent;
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
  disk,uniforms,release,features,
  // Evidence notes for what the GPU path draws on this planet, for captions.
  // Escaping-gas and dust-tail notes (task 025) are drawn on both the CPU
  // and GPU paths; they come from PlanetPhysics.outflow().
  notes:p=>[...(features(p)?.notes||[]),...(typeof PlanetPhysics!=='undefined'&&p?.name?PlanetPhysics.outflow(p)?.notes||[]:[])],
  caption:p=>(features(p)?.notes||[]).map(n=>n.effect.split(/[;(]/)[0].trim()+' ('+n.evidence+(n.credit?', '+n.credit.split(/[;(]/)[0].trim():'')+')').join(' · ')
 }
})();
