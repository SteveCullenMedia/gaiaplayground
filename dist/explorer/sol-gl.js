'use strict';
// Earth, the Moon and every other mapped, ringless Solar System body on the GPU (task 048, docs/design/SOL-MAPS.md).
// One full-screen triangle over the part of the disc that is on screen, so the cost follows the pixels shown and stops
// growing once the disc fills the view. Any failure returns null and sol.js keeps its CPU path. A film frame
// is a pure function of its inputs and the maps in place; only interactive views read a clock, to pick a resolution.
//
// Earth: measured maps (colour, water, relief, one real day of cloud) under a modelled atmosphere. The atmosphere is
// single scattering, ray-marched per pixel: Rayleigh coefficients 5.8, 13.5, 33.1e-6 /m and scale height 8 km (Bruneton
// & Neyret 2008, doi:10.1111/j.1467-8659.2008.01245.x); optical depth to the Sun by the Chapman function
// approximation of Schueler (GPU Pro 3, 2012). The aerosol amount is assumed. Sun glint on water: Cox & Munk 1954
// (doi:10.1364/JOSA.44.000838), slope variance 0.003 + 0.00512 U with an assumed wind U of 7 m/s.
// Moon: LROC colour and LOLA slopes, Lommel-Seeliger. The night side of both is dark: no earthshine or airglow is drawn.
const SolGL=(()=>{
 const {PI,min,max,sqrt,exp,pow,abs,floor,ceil,round,hypot,sin,cos,asin,atan2,tan,log2}=Math;
 // Shared by the shader and the CPU reference below. Lengths are in Earth radii.
 const RE=6371,AIR={top:60/RE,H:[8/RE,1.2/RE],R:[5.8e-3*RE,13.5e-3*RE,33.1e-3*RE],M:4e-3*RE,Mx:4e-3*RE/.9,g:.76,steps:10};
 const CLOUD={height:10/RE,albedo:.8,above:Math.exp(-10/8)},GLINT=.003+.00512*7,EXPOSURE={earth:1.3,moon:1.5};
 // Cloud drift relative to the ground: about 10 m/s eastward at the equator. Illustrative; the map is one fixed day.
 const DRIFT=.0216;                          // turns per day
 const AIRLESS=['rock','moon','pluto','io','europa','ganymede','callisto'],GAS=['jupiter'];
 const MONO=new Set(['cloudday','water','relief','night']);  // one channel is enough
 // ---- Zoom tiles: a cube sphere with equal-angle faces (scripts/pack-sol-tiles.py). ----
 const TILE=512,GUTTER=4,SIDE=TILE+2*GUTTER,CELLS=8;
 const TILED={earth:{color:[2,3],relief:[2]},moon:{color:[2,3],relief:[2]}};
 const FACES=[[[1,0,0],[0,1,0],[0,0,-1]],[[-1,0,0],[0,-1,0],[0,0,-1]],[[0,1,0],[-1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,-1]],[[0,0,1],[0,1,0],[1,0,0]],[[0,0,-1],[0,1,0],[-1,0,0]]];
 const LAYERS=36,CAP={still:2560,moving:1408};
 let off=false;
 try{off=new URLSearchParams(location.search).get('solgl')==='0'}catch{off=true}
 let state=off?'off':'idle',reason='',gl=null,canvas=null,program=null,slot=null,aniso=null,checked=false;
 let onChange=null,base='/explorer/sol/tiles/';
 const sheets=new Map();                      // body -> Map(layer -> {t, bytes, w, h})
 const stats={draws:0,pixels:0,tiles:0,failed:0};
 const F=x=>{const s=String(x);return /[.e]/.test(s)?s:s+'.'};
 const V3=a=>'vec3('+a.map(F).join(',')+')';
 const VERTEX=`#version 300 es
void main(){gl_Position=vec4(vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.,0.,1.);}`;
 const FRAGMENT=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
uniform sampler2D color,cloudday,water,relief,night;
uniform sampler2DArray tiles,rtiles;
uniform sampler2D index,rindex;
uniform vec4 rect;          // disc x of the left edge, disc y of the top edge, size of a pixel, height in pixels
uniform vec3 R,D,V,L;       // screen right, screen down, toward the viewer, toward the Sun: body frame
uniform float ib,drift,lights,exposure,centric;  // centric 1: the map's rows are planetocentric latitude
uniform int kind;           // 0 airless, 1 gas, 2 simple haze, 3 Earth, 4 Moon
uniform vec4 has,haze;      // has: cloud, water, relief, tiles
out vec4 colour;
const float PI=3.141592653589793;
float ramp(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
// One pixel's footprint on the surface: j along the limb-ward direction, k across it.
vec3 J,K;
vec2 lonlat(vec3 n){return vec2(atan(n.y,n.x)/(2.*PI)+.5,.5-asin(clamp(n.z,-1.,1.))/PI);}
vec2 slide(vec3 n,vec3 j){
 float c=max(length(n.xy),1e-3);
 return vec2(dot(j,vec3(-n.y,n.x,0.)/c)/(2.*PI*c),-dot(j,vec3(-n.z*n.x/c,-n.z*n.y/c,c))/PI);
}
vec4 grab(sampler2D s,vec2 uv,vec3 n){return textureGrad(s,uv,slide(n,J),slide(n,K));}
void face(vec3 d,out int f,out vec2 s){
 vec3 a=abs(d);
 if(a.x>=a.y&&a.x>=a.z){f=d.x>0.?0:1;s=vec2(sign(d.x)*d.y,-d.z)/a.x;}
 else if(a.y>=a.z){f=d.y>0.?2:3;s=vec2(-sign(d.y)*d.x,-d.z)/a.y;}
 else{f=d.z>0.?4:5;s=vec2(d.y,sign(d.z)*d.x)/a.z;}
 s=clamp(atan(s)/(PI*.5)+.5,0.,.999999);
}
// Finest loaded tile under d: rgb and weight. Tiles have no mipmaps, so they fade out where they would alias.
vec4 tile(sampler2DArray a,sampler2D idx,vec3 d,float px,vec2 span,float shift){
 int f;vec2 s;face(d,f,s);ivec2 c=ivec2(s*${CELLS}.);
 vec4 e=floor(texelFetch(idx,ivec2(f*${CELLS}+c.x,c.y),0)*255.+.5);
 if(e.r<.5)return vec4(0.);
 float n=exp2(e.g),fine=px*n*${TILE}./(PI*.5);
 vec2 q=(fract(s*n)*${TILE}.+${GUTTER}.)/${SIDE}.;q.y=q.y*span.x+shift;
 return vec4(textureLod(a,vec3(q,e.r-1.),0.).rgb,1.-ramp(2.,3.6,fine));
}
vec2 slope(vec2 v){v=(v*255.-128.)/127.;return sign(v)*v*v;}
vec2 bump(vec3 n,vec2 uv){
 vec2 h=vec2(.5,0.),g1=slide(n,J)*vec2(1.,.5),g2=slide(n,K)*vec2(1.,.5);float y=clamp(uv.y,.002,.998)*.5;
 vec2 s=slope(vec2(textureGrad(relief,vec2(uv.x,y),g1,g2).r,textureGrad(relief,vec2(uv.x,y+.5),g1,g2).r));
 if(has.w>0.){vec4 e=tile(rtiles,rindex,n,rect.z,vec2(.5),0.);if(e.a>0.){vec4 b=tile(rtiles,rindex,n,rect.z,vec2(.5),.5);s=mix(s,slope(vec2(e.r,b.r)),e.a);}}
 return s;
}
vec3 surface(vec3 n,vec2 uv,float mu){
 vec3 c=grab(color,uv,n).rgb;
 if(has.w>0.){
  int m=int(clamp(ceil(.7/mu),1.,6.));vec4 s=vec4(0.);
  for(int i=0;i<m;i++){vec4 e=tile(tiles,index,normalize(n+J*((float(i)+.5)/float(m)-.5)),rect.z,vec2(1.),0.);s+=vec4(e.rgb*e.a,e.a);}
  if(s.a>0.)c=mix(c,s.rgb/s.a,s.a/float(m));
 }
 return c;
}
// Chapman function (Schueler 2012): slant over vertical optical depth at x scale heights from the centre.
float chapman(float x,float m){
 float c=sqrt(x*PI*.5);
 if(m>=0.)return c/((c-1.)*m+1.);
 float s=sqrt(max(0.,1.-m*m))*x;return 2.*sqrt(s*PI*.5)*exp(min(x-s,40.))-c/((c-1.)*-m+1.);
}
const vec3 BR=${V3(AIR.R)};const vec2 H=vec2(${F(AIR.H[0])},${F(AIR.H[1])});const float BM=${F(AIR.M)},BX=${F(AIR.Mx)};
vec3 dim(float r,float m){
 vec2 d=exp(-(r-1.)/H)*H;
 return exp(-(BR*d.x*chapman(r/H.x,m)+vec3(BX*d.y*chapman(r/H.y,m))));
}
// Light scattered into the view between P+a V and P+b V, as a reflectance (1 = white surface under an overhead Sun).
vec3 air(vec3 P,float a,float b,out vec3 through){
 float h=(b-a)/${AIR.steps}.;vec2 seen=vec2(0.);vec3 r=vec3(0.),m=vec3(0.);
 for(int i=0;i<${AIR.steps};i++){
  vec3 p=P+V*(b-(float(i)+.5)*h);float l=length(p),mu=dot(p,L)/l;vec2 d=exp(-max(0.,l-1.)/H)*h;
  seen+=d*.5;
  if(mu>0.||l*sqrt(1.-mu*mu)>1.){vec3 t=dim(l,mu)*exp(-(BR*seen.x+vec3(BX*seen.y)));r+=t*d.x;m+=t*d.y;}
  seen+=d*.5;
 }
 through=exp(-(BR*seen.x+vec3(BX*seen.y)));
 float c=-dot(L,V),g=${F(AIR.g)};
 return PI*(BR*r*(3./(16.*PI)*(1.+c*c))+BM*m*(3./(8.*PI)*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5))));
}
float cover(vec3 n){vec2 uv=lonlat(n);float v=grab(cloudday,vec2(uv.x-drift,uv.y),n).r;return v*v;}
void main(){
 vec2 s=vec2(rect.x+gl_FragCoord.x*rect.z,rect.y+(rect.w-gl_FragCoord.y)*rect.z);
 // Work where the spheroid is a unit sphere: z is stretched by eq/polar.
 vec3 O=s.x*R+s.y*D,Q=vec3(O.xy,O.z*ib),A=vec3(V.xy,V.z*ib);
 float a2=dot(A,A),b2=dot(Q,A),near=sqrt(max(0.,dot(Q,Q)-b2*b2/a2));
 float edge=clamp((1.-near)/rect.z+.5,0.,1.);
 vec3 c=vec3(0.);float alpha=edge;
 if(edge>0.){
  float t=(-b2+sqrt(max(0.,b2*b2-a2*(dot(Q,Q)-1.))))/a2;
  vec3 P=O+t*V,n=normalize(vec3(P.xy,P.z*ib*ib));
  float mu0=dot(n,L),mu=max(1e-4,dot(n,V)),flat_=max(mu,.02);
  vec3 T=V-n*mu;float tl=length(T);T=tl>1e-5?T/tl:normalize(cross(n,vec3(.3,.5,.8)));
  J=T*rect.z/flat_;K=cross(n,T)*rect.z;
  vec3 at=centric>0.?normalize(vec3(n.xy,n.z/(ib*ib))):n;vec2 uv=lonlat(at);vec3 map=surface(at,uv,flat_);
  if(kind>=3){
   vec3 N=n;
   if(has.z>0.){vec2 b=bump(n,uv);float q=max(length(n.xy),1e-3);vec3 e=vec3(-n.y,n.x,0.)/q,u=cross(n,e);N=normalize(n-b.x*e-b.y*u);}
   float m0=dot(N,L);vec3 g=lin(map);
   if(kind==4){float m=max(.05,dot(N,V));c=g*(m0>0.?2.*m0/(m0+m):0.)*ramp(-.02,.012,mu0);}
   else{
    vec3 sun=mu0>-.12?dim(1.,mu0)*ramp(-.03,.02,mu0):vec3(0.);float cloud=0.,shade=0.;vec3 top=sun;
    if(has.x>0.){
     cloud=cover(normalize(n+V*(${F(CLOUD.height)}/max(mu,.08))));
     // The shadow falls on the ground away from the Sun; the ground under a point looks back toward the Sun.
     shade=cover(normalize(n+L*(${F(CLOUD.height)}/max(mu0,.06))))*ramp(-.02,.06,mu0);
     float lift=1.+${F(CLOUD.height)};top=mu0>-.12?dim(lift,mu0)*ramp(-.055,.02,mu0):vec3(0.);
    }
    vec3 sky=.12*vec3(.55,.8,1.)*ramp(-.1,.35,mu0);
    c=g*(max(0.,m0)*sun*(1.-.8*shade)+sky);
    if(has.y>0.&&mu0>0.){
     float w=grab(water,uv,n).r;vec3 h=normalize(L+V);float z=max(dot(n,h),1e-3),z2=z*z,f=.02+.98*pow(1.-max(0.,dot(h,V)),5.);
     float p=exp(-(1.-z2)/(z2*${F(GLINT)}))/(PI*${F(GLINT)});
     c+=w*(1.-shade)*sun*min(4.,PI*f*p/(4.*max(mu,.05)*z2*z2));
    }
    vec3 white=vec3(${F(CLOUD.albedo)})*(max(0.,mu0+.02)*top+sky);
    if(lights>0.&&mu0<.05){float e=max(0.,grab(night,uv,n).r-.14)/.86;c+=vec3(1.,.78,.46)*e*e*.8*(1.-ramp(-.12,.02,mu0));}
    vec3 thr,s0=air(n,0.,(sqrt(mu*mu+${F(2*AIR.top+AIR.top**2)})-mu),thr);
    // Only the air above the cloud tops lies between them and the viewer.
    c=mix(c*thr+s0,white*pow(thr,vec3(${F(CLOUD.above)}))+s0*${F(CLOUD.above)},cloud);
   }
   c=pow(clamp(c*exposure,0.,1.),vec3(1./2.2))*edge;
  }else{
   float k=kind==0?(mu0>0.?1.8*mu0/(mu0+mu):0.):kind==1?(mu0>0.?pow(mu0,.92)*pow(mu,-.08):0.):.92*max(0.,mu0)+.08*ramp(-.1,.15,mu0);
   c=map*k;if(kind>0)c+=haze.rgb*pow(1.-mu,3.)*ramp(-.15,.3,mu0)*.9;
   c=pow(clamp(c,0.,1.),vec3(.625))*edge;
  }
 }
 if(edge<1.&&kind==3&&near<1.+${F(AIR.top)}){
  float mid=-b2/a2,w=sqrt(max(0.,(1.+${F(AIR.top)})*(1.+${F(AIR.top)})-near*near))/sqrt(a2);vec3 thr;
  // The atmosphere is a shell on the unit sphere, so march in the stretched frame.
  vec3 g=pow(clamp(air(Q,mid-w,mid+w,thr)*exposure,0.,1.),vec3(1./2.2));
  c+=g*(1.-edge);alpha=max(alpha,edge+(1.-edge)*max(g.r,max(g.g,g.b)));
 }else if(edge<1.&&(kind==1||kind==2)&&near-1.<haze.w*3.){
  float k=exp(-(near-1.)/haze.w)*ramp(-.25,.35,dot(O/length(s),L))*.85;vec3 g=pow(clamp(haze.rgb*k,0.,1.),vec3(.625))*min(1.,k);
  c+=g*(1.-edge);alpha=edge+(1.-edge)*min(1.,k);
 }
 colour=vec4(min(c,vec3(alpha)),alpha);
}`;
 const NAMES=['rect','R','D','V','L','ib','drift','lights','exposure','centric','kind','has','haze'],SAMPLERS=['color','cloudday','water','relief','night','tiles','rtiles','index','rindex'];
 function fail(why,error){
  state='failed';reason=why+(error?': '+error.message:'');
  if(typeof console!=='undefined')console.warn('SolGL off, CPU path in use. '+reason);
  sheets.clear();dropTiles();
  setTimeout(()=>onChange?.('lost'),0);return null
 }
 function init(){
  try{
   canvas=document.createElement('canvas');
   gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
   if(!gl){state='failed';reason='no WebGL2';return false}
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('context lost')});
   canvas.addEventListener('webglcontextrestored',()=>{if(build()){state='ready';reason='';onChange?.('restored')}});
   if(!build())return false;
   state='ready';return true
  }catch(e){fail('init',e);return false}
 }
 function build(){
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader');return s};
  try{
   program=gl.createProgram();gl.attachShader(program,make(gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,make(gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'link');
   // A software renderer (no graphics hardware) starts small; every real GPU starts at full size.
   const info=gl.getExtension('WEBGL_debug_renderer_info'),name=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):'';
   if(/swiftshader|llvmpipe|software|basic render/i.test(name)){quality=.45;limit=1024}
   gl.useProgram(program);slot={};for(const n of NAMES)slot[n]=gl.getUniformLocation(program,n);
   SAMPLERS.forEach((n,i)=>gl.uniform1i(gl.getUniformLocation(program,n),i));
   aniso=gl.getExtension('EXT_texture_filter_anisotropic');gl.bindVertexArray(gl.createVertexArray());
   blank=null;checked=false;return true
  }catch(e){fail('shader',e);return false}
 }
 const ready=()=>state==='ready'||state==='idle'&&init();
 function store(){gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)}
 const wrap=(target,list)=>{for(const [k,v] of list)gl.texParameteri(target,k,v)};
 // ---- Whole-globe maps, handed over by sol.js. Returns false when the GPU cannot take the image. ----
 const bytesOf=(layer,w,h)=>round(w*h*(MONO.has(layer)?1:4)*4/3);
 function upload(id,layer,img){
  if(!ready())return false;
  try{
   const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight,one=MONO.has(layer),t=gl.createTexture();
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);store();
   const put=mono=>mono?gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,img):gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);
   // A browser that will not put an image in a one-channel texture gets a four-channel one; the shader reads red either way.
   put(one);if(one&&gl.getError()!==gl.NO_ERROR)put(false);
   gl.generateMipmap(gl.TEXTURE_2D);
   wrap(gl.TEXTURE_2D,[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]);
   if(aniso&&limit===Infinity)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   if(gl.getError()!==gl.NO_ERROR){gl.deleteTexture(t);if(layer==='color')fail('map upload');return false}
   let set=sheets.get(id);if(!set)sheets.set(id,set=new Map());
   if(set.has(layer))gl.deleteTexture(set.get(layer).t);
   set.set(layer,{t,w,h,bytes:bytesOf(layer,w,h)});return true
  }catch(e){if(layer==='color')fail('map upload',e);return false}
 }
 let blank=null;
 function empty(){
  if(blank)return blank;
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);store();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  const a=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,a);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  for(const [g,x] of [[gl.TEXTURE_2D,t],[gl.TEXTURE_2D_ARRAY,a]]){gl.bindTexture(g,x);wrap(g,[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST]])}
  return blank={t,a}
 }
 // ---- Tiles. One texture array per kind (colour, relief), shared by the bodies; least recently used tiles are replaced.
 const pools=new Map();                       // kind -> {tex, layers:[{key,used}], byKey}
 const pages=new Map();                       // 'moon/color' -> index texture bookkeeping
 const missing=new Map(),busy=new Map();let queue=[],tick=0,serial=0;
 const tileBytes=kind=>SIDE*SIDE*(kind==='relief'?2:4);
 function room(kind){
  // Take what the map budget has left, up to LAYERS tiles; below 8 tiles it is not worth having.
  if(typeof SolMaps==='undefined'||!SolMaps.budget)return LAYERS;
  const b=SolMaps.budget();return min(LAYERS,floor((b.limit-b.used-8*1048576)/tileBytes(kind)/(kind==='color'?1.5:1)))
 }
 function pool(kind){
  let p=pools.get(kind);if(p)return p;
  const n=room(kind);if(n<8)return null;
  const tex=gl.createTexture(),relief=kind==='relief';gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,relief?gl.R8:gl.RGBA8,SIDE,relief?2*SIDE:SIDE,n);
  wrap(gl.TEXTURE_2D_ARRAY,[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]);
  p={kind,tex,layers:Array.from({length:n},()=>({key:null,used:0})),byKey:new Map(),bytes:n*tileBytes(kind)};
  pools.set(kind,p);report();return p
 }
 // Index: for each of 8x8 cells on six faces, the layer (plus one) and level of the finest tile in place.
 function page(id,kind){
  const k=id+'/'+kind;let g=pages.get(k);
  if(!g)pages.set(k,g={id,kind,tex:null,stale:true});
  if(g.tex&&!g.stale)return g.tex;
  const data=new Uint8Array(6*CELLS*CELLS*4),p=pools.get(kind);
  if(p)for(const L of TILED[id][kind])p.layers.forEach((s,i)=>{
   if(!s.key||!s.key.startsWith(k+'/'+L+'/'))return;
   const [f,x,y]=s.key.split('/')[3].split('-').map(Number),n=CELLS>>L;
   for(let v=0;v<n;v++)for(let u=0;u<n;u++){const o=4*((y*n+v)*6*CELLS+f*CELLS+x*n+u);data[o]=i+1;data[o+1]=L}
  });
  g.tex??=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,g.tex);store();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,6*CELLS,CELLS,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  wrap(gl.TEXTURE_2D,[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST]]);
  g.stale=false;return g.tex
 }
 const centres=new Map();
 function centre(L,f,x,y){
  const k=L+'/'+f+'-'+x+'-'+y;let c=centres.get(k);if(c)return c;
  const n=2**L,[N,U,W]=FACES[f],at=(i,j)=>{const a=tan(((x+i)/n*2-1)*PI/4),b=tan(((y+j)/n*2-1)*PI/4),d=N.map((v,q)=>v+a*U[q]+b*W[q]),l=hypot(...d);return d.map(v=>v/l)};
  const m=at(.5,.5),r=max(...[[0,0],[1,0],[0,1],[1,1]].map(([i,j])=>Math.acos(min(1,at(i,j).reduce((s,v,q)=>s+v*m[q],0)))));
  centres.set(k,c={m,r});return c
 }
 // Tiles of a level that are on screen, nearest the middle of the view first. o: draw() input plus the visible rect.
 function visible(L,q,rect){
  const list=[],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mx=(rect[0]+rect[2])/2,my=(rect[1]+rect[3])/2;
  for(let f=0;f<6;f++)for(let y=0;y<2**L;y++)for(let x=0;x<2**L;x++){
   const {m,r}=centre(L,f,x,y),z=dot(m,q.V);if(z<-sin(r)*.6)continue;
   const sx=dot(m,q.R),sy=dot(m,q.D);
   if(sx+r<rect[0]||sx-r>rect[2]||sy+r<rect[1]||sy-r>rect[3])continue;
   list.push({key:L+'/'+f+'-'+x+'-'+y,far:hypot(sx-mx,sy-my)+(z<.25?1:0)})
  }
  return list.sort((a,b)=>a.far-b.far)
 }
 // Level wanted when one device pixel covers `px` radians at the disc centre. null: the whole-globe map is enough.
 function level(id,kind,px,sheet){
  const have=TILED[id]?.[kind];if(!have)return null;
  // `fine`: tile texels per device pixel. Above 3 the tile would alias (and fades out); the globe map serves there.
  const fine=L=>2**L*TILE*px/(PI/2);
  if(px*sheet/(2*PI)>1.15||fine(have[0])>3)return null;
  return have.find(L=>fine(L)>=.75)??have.at(-1)
 }
 function request(id,q,px,rect){
  tick++;const set=sheets.get(id),want=[];
  for(const kind of ['color','relief']){
   const s=set.get(kind);if(!s)continue;
   const L=level(id,kind,px,s.w);if(L==null)continue;
   const p=pool(kind);if(!p)continue;
   for(const v of visible(L,q,rect).slice(0,p.layers.length)){
    const key=id+'/'+kind+'/'+v.key,i=p.byKey.get(key);
    if(i!=null)p.layers[i].used=tick;else if(!busy.has(key)&&!(missing.get(key)>Date.now()))want.push({key,kind,id,far:v.far})
   }
  }
  // The newest view decides what is fetched next: a tile scrolled past is no longer worth loading.
  queue=want.sort((a,b)=>a.far-b.far);pump()
 }
 function pump(){
  while(busy.size<6&&queue.length){const j=queue.shift();if(!busy.has(j.key)){const mine=serial;busy.set(j.key,mine);bring(j,mine)}}
 }
 async function bring({key,kind,id},mine){
  let img=null;
  try{
   const [,,L,xy]=key.split('/'),r=await fetch(base+id+'-'+kind+'/'+L+'/'+xy+'.webp');
   if(!r.ok)throw Error('tile '+r.status);
   const blob=await r.blob();
   try{img=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch{img=await createImageBitmap(blob)}
   if(mine===serial&&state==='ready'){landed.push({key,kind,id,img});onChange?.('tile');return}
  }catch{stats.failed++;missing.set(key,Date.now()+30000)}
  img?.close?.();if(busy.get(key)===mine)busy.delete(key);pump();if(mine===serial)onChange?.('tile')
 }
 // Tiles wait here, decoded, for the next pictures: at most PLACE of them (about 1 MB each) are uploaded per picture.
 // They stay in `busy` meanwhile, so no more than six are ever loading or waiting.
 const PLACE=2;let landed=[];
 function settleTiles(){
  if(!landed.length)return;
  for(const t of landed.splice(0,PLACE)){try{place(t.key,t.kind,t.id,t.img)}catch{stats.failed++;missing.set(t.key,Date.now()+30000)}t.img.close?.();busy.delete(t.key)}
  pump();if(landed.length)setTimeout(()=>onChange?.('tile'),0)   // after this picture, or the redraw it asks for is lost
 }
 function place(key,kind,id,img){
  const p=pools.get(kind);if(!p)return;
  let i=0;p.layers.forEach((s,k)=>{if((s.key?s.used:-1)<(p.layers[i].key?p.layers[i].used:-1))i=k});
  const s=p.layers[i];if(s.key){p.byKey.delete(s.key);const [b,k]=s.key.split('/');const g=pages.get(b+'/'+k);if(g)g.stale=true}
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D_ARRAY,p.tex);store();
  const relief=kind==='relief';
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,SIDE,relief?2*SIDE:SIDE,1,relief?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,img);
  s.key=key;s.used=tick;p.byKey.set(key,i);stats.tiles++;const g=pages.get(id+'/'+kind);if(g)g.stale=true
 }
 function report(){
  if(typeof SolMaps==='undefined'||!SolMaps.external)return;
  let n=canvas&&state==='ready'?canvas.width*canvas.height*8:0;for(const p of pools.values())n+=p.bytes;
  SolMaps.external('sol-gl',n)
 }
 // Free the tiles (all bodies) or one body's whole-globe textures and tiles.
 function dropTiles(){
  serial++;queue=[];busy.clear();for(const t of landed)t.img.close?.();landed=[];
  if(gl&&state==='ready'){for(const p of pools.values())gl.deleteTexture(p.tex);for(const g of pages.values())if(g.tex)gl.deleteTexture(g.tex)}
  pools.clear();pages.clear();report()
 }
 function release(id){
  for(const [k,set] of [...sheets])if(!id||k===id){if(state==='ready')for(const s of set.values())gl.deleteTexture(s.t);sheets.delete(k)}
  if(!id||id in TILED&&![...pools.values()].some(p=>p.layers.some(s=>s.key&&!s.key.startsWith(id+'/'))))dropTiles();
  if(!id&&canvas&&state==='ready')canvas.width=canvas.height=16;
  report()
 }
 function forget(id,layer){const set=sheets.get(id),s=set?.get(layer);if(!s)return;if(state==='ready')gl.deleteTexture(s.t);set.delete(layer)}
 // ---- Draw. q: {id, body, x, y, r, R, D, V, L, dpr, moving, days, lights, detail, box}. box: visible part of the
 // caller's plane [x0, y0, x1, y1]; everything outside it is skipped. Returns {width, height} or null. ----
 const kindOf=(id,k)=>id==='earth'?3:id==='moon'?4:AIRLESS.includes(k)?0:GAS.includes(k)?1:2;
 // While the view changes, the picture may drop resolution to keep up; when it stops, one more draw at full resolution
 // follows. Films and stills (detail: false) never take this path, so they repeat. Judged by how late the frame after a
 // draw comes, not by the time between draws: a slow finger is not a slow device. One late frame (a map arriving) changes
 // nothing; three in a row do.
 let quality=1,limit=Infinity,ended=0,pose='',lively=false,settle=null,timing=false,late=0;
 function clock(now){
  if(timing||typeof requestAnimationFrame!=='function')return;
  timing=true;requestAnimationFrame(()=>{
   timing=false;const gap=performance.now()-now;late=gap>34?late+1:0;
   if(late>2)quality=max(.3,quality*.8);else if(gap<20)quality=min(1,quality*1.05)
  })
 }
 function pace(q,now){
  const next=[q.id,q.r,q.x,q.y,...q.V,...q.R,q.L[0]].join(),changed=next!==pose;pose=next;
  if(!changed)return lively=false;
  const near=now-ended<250;                   // idle time since the last picture, so a slow one still counts as motion
  if(near&&lively)clock(now);
  lively=near||q.moving;
  if(lively&&!q.moving){clearTimeout(settle);settle=setTimeout(()=>onChange?.('tile'),170)}
  return lively
 }
 // The tile on screen: device pixels, capped, so the work stops growing with the radius.
 function plan({x,y,r,dpr=1,moving,box,ext,quality=1}){
  const X0=max(x-r*ext,box?.[0]??-Infinity),Y0=max(y-r*ext,box?.[1]??-Infinity),X1=min(x+r*ext,box?.[2]??Infinity),Y1=min(y+r*ext,box?.[3]??Infinity);
  if(!(X1>X0&&Y1>Y0))return null;
  const x0=floor(X0*dpr)/dpr,y0=floor(Y0*dpr)/dpr,long=max(X1-x0,Y1-y0)*dpr,k=min(1,(moving?CAP.moving*quality:min(CAP.still,limit))/long)*dpr;
  const w=max(1,ceil((X1-x0)*k)),h=max(1,ceil((Y1-y0)*k));
  return {x0,y0,w,h,scale:k,step:1/(k*r),cw:w/k,ch:h/k}
 }
 function draw(c,q){
  if(!ready())return null;
  const set=sheets.get(q.id);if(!set?.get('color'))return null;
  try{
   if(gl.isContextLost())return fail('context lost');
   const {id,body:b,r,x,y}=q,kind=kindOf(id,b.kind),atmo=kind===1||kind===2?b.atmo:null;
   const ext=(kind===3?1+AIR.top:atmo?1+atmo[3]*3:1)+1.5/(r*(q.dpr||1)),still=q.detail===false,p=plan({...q,ext,quality,moving:still?q.moving:pace(q,performance.now())||q.moving});
   if(!p)return {width:0,height:0};
   const W=min(4096,ceil(p.w/256)*256),H=min(4096,ceil(p.h/256)*256);
   // Views only grow the buffer. A film frame gets its own size, so it repeats to the last bit whatever was drawn before.
   if(still&&(canvas.width!==W||canvas.height!==H)){canvas.width=W;canvas.height=H;report()}
   else if(canvas.width<W||canvas.height<H){canvas.width=max(canvas.width,W);canvas.height=max(canvas.height,H);report()}
   const rect=[(p.x0-x)/r,(p.y0-y)/r,(p.x0+p.cw-x)/r,(p.y0+p.ch-y)/r],tiled=q.detail!==false&&TILED[id];
   if(tiled){settleTiles();request(id,q,p.step,rect)}
   const e=empty(),bind=(i,t,target)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(target,t)};
   ['color','cloudday','water','relief','night'].forEach((n,i)=>bind(i,set.get(n)?.t||e.t,gl.TEXTURE_2D));
   const mine=k=>tiled&&pools.has(k)?page(id,k):null,i1=mine('color'),i2=mine('relief');
   bind(5,i1?pools.get('color').tex:e.a,gl.TEXTURE_2D_ARRAY);bind(6,i2?pools.get('relief').tex:e.a,gl.TEXTURE_2D_ARRAY);
   bind(7,i1||e.t,gl.TEXTURE_2D);bind(8,i2||e.t,gl.TEXTURE_2D);
   // Clear all of it: scaling the picture into the page can touch the pixels just outside it.
   gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.viewport(0,0,p.w,p.h);gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,p.w,p.h);gl.useProgram(program);
   gl.uniform4f(slot.rect,rect[0],rect[1],p.step,p.h);
   for(const k of 'RDVL')gl.uniform3fv(slot[k],q[k]);
   gl.uniform1f(slot.ib,b.eq/b.polar);gl.uniform1f(slot.drift,drift(q.days));gl.uniform1f(slot.lights,q.lights&&set.has('night')?1:0);
   gl.uniform1f(slot.exposure,EXPOSURE[id]||1);gl.uniform1i(slot.kind,kind);gl.uniform1f(slot.centric,q.centric?1:0);
   gl.uniform4f(slot.has,+set.has('cloudday'),+set.has('water'),+set.has('relief'),+!!tiled);
   gl.uniform4fv(slot.haze,atmo||[0,0,0,1]);
   gl.drawArrays(gl.TRIANGLES,0,3);
   if(!checked){if(gl.getError()!==gl.NO_ERROR)return fail('first frame check');checked=true}
   c.drawImage(canvas,0,canvas.height-p.h,p.w,p.h,p.x0,p.y0,p.cw,p.ch);
   ended=performance.now();stats.draws++;stats.pixels=p.w*p.h;return {width:p.w,height:p.h}
  }catch(e){return fail('draw',e)}
 }
 const drift=days=>{const d=(days||0)*DRIFT;return d-floor(d)};
 // ---- The same Earth and Moon on the CPU: the fallback, and the reference the shader is tested against. No tiles.
 // t: {color, cloudday, water, relief, night}, each {w, h, data, ch} with bytes. Fills an S x S canvas of half-width ext.
 function look(s,u,v,out,oy=0,span=1){
  const W=s.w,H=s.h*span,x=u*W-.5,y=min(H-1.001,max(0,v*H-.5)),i=floor(x),j=floor(y),fx=x-i,fy=y-j,a=((i%W)+W)%W,b=(a+1)%W,row=oy*s.h,n=s.ch;
  const p=(j+row)*W,q=(min(H-1,j+1)+row)*W;
  for(let k=0;k<n&&k<3;k++)out[k]=((s.data[(p+a)*n+k]*(1-fx)+s.data[(p+b)*n+k]*fx)*(1-fy)+(s.data[(q+a)*n+k]*(1-fx)+s.data[(q+b)*n+k]*fx)*fy)/255;
  return out
 }
 const ramp=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 function chapman(x,m){
  const c=sqrt(x*PI/2);if(m>=0)return c/((c-1)*m+1);
  const s=sqrt(max(0,1-m*m))*x;return 2*sqrt(s*PI/2)*exp(min(x-s,40))-c/((c-1)*-m+1)
 }
 function dim(r,m){
  const a=exp(-(r-1)/AIR.H[0])*AIR.H[0]*chapman(r/AIR.H[0],m),b=exp(-(r-1)/AIR.H[1])*AIR.H[1]*chapman(r/AIR.H[1],m)*AIR.Mx;
  return AIR.R.map(k=>exp(-(k*a+b)))
 }
 function air(P,V,L,a,b){
  const h=(b-a)/AIR.steps,r=[0,0,0],m=[0,0,0];let s0=0,s1=0;
  for(let i=0;i<AIR.steps;i++){
   const t=b-(i+.5)*h,x=P[0]+V[0]*t,y=P[1]+V[1]*t,z=P[2]+V[2]*t,l=hypot(x,y,z),mu=(x*L[0]+y*L[1]+z*L[2])/l;
   const d0=exp(-max(0,l-1)/AIR.H[0])*h,d1=exp(-max(0,l-1)/AIR.H[1])*h;s0+=d0/2;s1+=d1/2;
   if(mu>0||l*sqrt(1-mu*mu)>1){const T=dim(l,mu);for(let k=0;k<3;k++){const q=T[k]*exp(-(AIR.R[k]*s0+AIR.Mx*s1));r[k]+=q*d0;m[k]+=q*d1}}
   s0+=d0/2;s1+=d1/2
  }
  const c=-(L[0]*V[0]+L[1]*V[1]+L[2]*V[2]),g=AIR.g,pr=3/16*(1+c*c),pm=3/8*(1-g*g)*(1+c*c)/((2+g*g)*pow(1+g*g-2*g*c,1.5));
  return {add:r.map((v,k)=>AIR.R[k]*v*pr+AIR.M*m[k]*pm),through:AIR.R.map(k=>exp(-(k*s0+AIR.Mx*s1)))}
 }
 // Seen from far away the air over a point depends only on its view and Sun angles (the angle between the two is one
 // number for the whole picture), so the march is done once per picture on a grid of the two cosines.
 const NM=48,NS=128;
 function veil(V,L){
  const vl=V[0]*L[0]+V[1]*L[1]+V[2]*L[2],vs=sqrt(max(0,1-vl*vl)),v=[0,0,1],l=[vs,0,vl],grid=new Float32Array(NM*NS*6);
  for(let j=0;j<NM;j++)for(let i=0;i<NS;i++){
   const mu=max(1e-4,(j/(NM-1))**2),m0=-.3+1.3*i/(NS-1),q=sqrt(max(0,1-mu*mu)),x=vs>1e-6?min(q,max(-q,(m0-mu*vl)/vs)):0,n=[x,sqrt(max(0,q*q-x*x)),mu];
   const a=air(n,v,l,0,sqrt(mu*mu+2*AIR.top+AIR.top**2)-mu),o=6*(j*NS+i);for(let k=0;k<3;k++){grid[o+k]=a.add[k];grid[o+3+k]=a.through[k]}
  }
  const out={add:[0,0,0],through:[0,0,0]};
  return (mu,m0)=>{
   const y=min(NM-1.001,sqrt(mu)*(NM-1)),x=min(NS-1.001,max(0,(m0+.3)/1.3*(NS-1))),j=floor(y),i=floor(x),fy=y-j,fx=x-i,o=6*(j*NS+i),d=6*NS;
   for(let k=0;k<6;k++){const w=(grid[o+k]*(1-fx)+grid[o+6+k]*fx)*(1-fy)+(grid[o+d+k]*(1-fx)+grid[o+d+6+k]*fx)*fy;k<3?out.add[k]=w:out.through[k-3]=w}
   return out
  }
 }
 function sunlight(r){const t=Array.from({length:513},(_,i)=>dim(r,-.12+1.12*i/512));return m=>{const x=min(511.999,max(0,(m+.12)/1.12*512)),i=floor(x),f=x-i,a=t[i],b=t[i+1];return [a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f,a[2]*(1-f)+b[2]*f]}}
 let low=null,high=null;
 function paint(cv,{id,body:b,R,D,V,L,S,ext,days,lights},t){
  const g=cv.getContext('2d'),img=g.createImageData(S,S),o=img.data,earth=id==='earth',ib=b.eq/b.polar,step=2*ext/S,E=EXPOSURE[id],dr=drift(days);
  const haze=earth?veil(V,L):null;low??=sunlight(1);high??=sunlight(1+CLOUD.height);
  const px=[0,0,0],one=[0,0,0],dot=(a,c)=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2],unit=a=>{const l=hypot(a[0],a[1],a[2]);return [a[0]/l,a[1]/l,a[2]/l]};
  const uv=n=>[atan2(n[1],n[0])/(2*PI)+.5,.5-asin(min(1,max(-1,n[2])))/PI],bend=v=>{v=(v*255-128)/127;return Math.sign(v)*v*v};
  const cover=n=>{const [u,v]=uv(n);look(t.cloudday,u-dr,v,one);return one[0]*one[0]};
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const sx=-ext+(i+.5)*step,sy=-ext+(j+.5)*step,O=[0,1,2].map(k=>sx*R[k]+sy*D[k]),Q=[O[0],O[1],O[2]*ib],A=[V[0],V[1],V[2]*ib];
   const a2=dot(A,A),b2=dot(Q,A),near=sqrt(max(0,dot(Q,Q)-b2*b2/a2)),edge=min(1,max(0,(1-near)/step+.5)),at=4*(j*S+i);let c=[0,0,0],alpha=edge;
   if(edge>0){
    const s=(-b2+sqrt(max(0,b2*b2-a2*(dot(Q,Q)-1))))/a2,P=O.map((v,k)=>v+s*V[k]),n=unit([P[0],P[1],P[2]*ib*ib]),mu0=dot(n,L),mu=max(1e-4,dot(n,V)),[u,v]=uv(n);
    look(t.color,u,v,px);let N=n;const q0=max(hypot(n[0],n[1]),1e-3);
    if(t.relief){
     const y=min(.998,max(.002,v)),se=bend(look(t.relief,u,y,one,0,.5)[0]),sn=bend(look(t.relief,u,y,one,.5,.5)[0]),e=[-n[1]/q0,n[0]/q0,0],w=[n[1]*e[2]-n[2]*e[1],n[2]*e[0]-n[0]*e[2],n[0]*e[1]-n[1]*e[0]];
     N=unit(n.map((v,k)=>v-se*e[k]-sn*w[k]))
    }
    const m0=dot(N,L),ground=[pow(px[0],2.2),pow(px[1],2.2),pow(px[2],2.2)];
    if(!earth){const m=max(.05,dot(N,V)),k=(m0>0?2*m0/(m0+m):0)*ramp(-.02,.012,mu0);c=ground.map(v=>v*k)}
    else{
     const k=mu0>-.12?ramp(-.03,.02,mu0):0,sun=k?low(mu0).map(v=>v*k):[0,0,0];let cloud=0,shade=0,top=sun;
     if(t.cloudday){
      const h=CLOUD.height;cloud=cover(unit(n.map((v,k)=>v+V[k]*h/max(mu,.08))));shade=cover(unit(n.map((v,k)=>v+L[k]*h/max(mu0,.06))))*ramp(-.02,.06,mu0);
      const w=ramp(-.055,.02,mu0);top=mu0>-.12?high(mu0).map(v=>v*w):[0,0,0]
     }
     const s0=.12*ramp(-.1,.35,mu0),sky=[.55*s0,.8*s0,s0];
     c=ground.map((v,k)=>v*(max(0,m0)*sun[k]*(1-.8*shade)+sky[k]));
     if(t.water&&mu0>0){
      const w=look(t.water,u,v,one)[0],h=unit(L.map((v,k)=>v+V[k])),z=max(dot(n,h),1e-3),z2=z*z,f=.02+.98*pow(1-max(0,dot(h,V)),5),p=exp(-(1-z2)/(z2*GLINT))/(PI*GLINT),y=w*(1-shade)*min(4,PI*f*p/(4*max(mu,.05)*z2*z2));
      c=c.map((v,k)=>v+y*sun[k])
     }
     const white=top.map((v,k)=>CLOUD.albedo*(max(0,mu0+.02)*v+sky[k]));
     if(lights&&t.night&&mu0<.05){const e=max(0,look(t.night,u,v,one)[0]-.14)/.86,y=e*e*.8*(1-ramp(-.12,.02,mu0));c[0]+=y;c[1]+=.78*y;c[2]+=.46*y}
     const a=haze(mu,mu0);c=c.map((v,k)=>(v*a.through[k]+a.add[k])*(1-cloud)+(white[k]*pow(a.through[k],CLOUD.above)+a.add[k]*CLOUD.above)*cloud)
    }
    c=c.map(v=>pow(min(1,max(0,v*E)),1/2.2)*edge)
   }
   if(edge<1&&earth&&near<1+AIR.top){
    const mid=-b2/a2,w=sqrt(max(0,(1+AIR.top)**2-near*near))/sqrt(a2),y=air(Q,V,L,mid-w,mid+w).add.map(v=>pow(min(1,max(0,v*E)),1/2.2));
    c=c.map((v,k)=>v+y[k]*(1-edge));alpha=max(alpha,edge+(1-edge)*max(...y))
   }
   if(alpha>0){for(let k=0;k<3;k++)o[at+k]=255*min(1,c[k]/alpha);o[at+3]=255*alpha}
  }
  g.putImageData(img,0,0)
 }
 return {
  // Bodies this renderer takes over when their colour map is in place.
  takes:(id,b)=>!off&&state!=='failed'&&!!b&&(AIRLESS.includes(b.kind)||GAS.includes(b.kind)||['mars','veil','earth'].includes(b.kind)),
  own:id=>id==='earth'||id==='moon',mono:layer=>MONO.has(layer),
  upload,has:(id,layer='color')=>!!sheets.get(id)?.has(layer),forget,release,dropTiles,draw,paint,plan,level,visible,drift,
  set onChange(f){onChange=f},setBase(b){base=b},
  status:()=>({state,reason,pending:busy.size+queue.length,placed:[...pools.values()].reduce((n,p)=>n+p.byKey.size,0),levels:[...pools.values()].flatMap(p=>[...p.byKey.keys()]).reduce((o,k)=>{const l=k.split('/').slice(0,3).join('/');o[l]=(o[l]||0)+1;return o},{}),quality,buffer:canvas?[canvas.width,canvas.height]:null,...stats}),
  context:()=>gl,
  finish:()=>{if(state==='ready')gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))},
  AIR,CAP,TILED,FACES
 }
})();
if(typeof module!=='undefined')module.exports=SolGL;
