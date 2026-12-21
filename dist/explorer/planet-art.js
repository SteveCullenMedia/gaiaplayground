// Additional illustrative materials for the existing rotating sphere renderer.
// Keep the catalog immutable. The names seed art direction, never geology,
// rotation periods, wind speeds, surface maps or atmospheric detections.
const PlanetArt=(()=>{
 const {sin,cos,PI,min,max,floor,sqrt,abs}=Math;
 const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 const mix=(a,b,w)=>a+(b-a)*w;

 // A low-frequency periodic layer, separate from the height or cloud field.
 // Wrap in longitude. Sampling this on the sphere keeps the terminator and
 // texture attached to their separate physical frames during close passes.
 function fieldNoise(random){
  const values=new Float32Array(128*128);
  for(let i=0;i<values.length;i++)values[i]=random()*2-1;
  return (u,v,nx,ny)=>{
   const x=u*nx,y=v*ny,i=floor(x),j=floor(y);
   const a=ramp(x-i),b=ramp(y-j),l=(i+nx)%nx,r=(i+1+nx)%nx;
   const top=(j&127)*128,bottom=((j+1)&127)*128;
   return mix(mix(values[top+l],values[top+r],a),mix(values[bottom+l],values[bottom+r],a),b)
  }
 }
 function bake(map,body,style,seed){
  if(!style.small&&!style.gas)return;
  let state=seed||1;
  const random=()=>{
   state^=state<<13;state^=state>>>17;state^=state<<5;
   return (state>>>0)/4294967296
  };
  const noise=fieldNoise(random);
  const {field,width:w,height:h,bands,offset}=map;
  const tone=new Uint8Array(w*h),vein=new Uint8Array(w*h);
  const variety=random(),accent=random(),phase=random()*2*PI;
  const swirls=style.gas,base=.72+random()*.56;
  const preserve=swirls?1:.04+.96*(1-ramp(style.heat*2));
  const shift=swirls?random()*.009:0;
  for(let y=0,k=0;y<h;y++){
   const v=y/(h-1),lat=abs(v-.5)*2,polar=ramp((1-lat)*9);
   const jet=sin(v*bands+offset);
   for(let x=0;x<w;x++,k++){
    const u=x/w,g=field[k];
    if(swirls){
     // Uprushing bright threads pull through the underlying vortices. A
     // second, more gently varying layer will drift over them in paint().
     const a=u+.055*g+.021*jet;
     const b=v+.038*g+shift*sin(phase+u*PI*6+v*19);
     const curl=noise(a,b,14,13);
     const wisp=noise(a+.024*curl,b+.021*curl,38,91);
     const haze=noise(a,b,7,11)*.24+.26*curl+.16*wisp;
     const tint=.16*sin(phase+b*bands*1.12)+.12*cos(phase+b*bands*.58);
     tone[k]=255*mix(.5,ramp(.48+tint+.59*g+haze),polar);
     vein[k]=255*polar*ramp((curl+.47*wisp+.36*g-.18)*2);
     field[k]+=.082*polar*(curl+.54*wisp)
    }else{
     // Domain-warp the mineral provinces and loft narrow escarpments along
     // contour lines. Frost and incandescent channels are artistic scenarios.
     const broad=noise(u,v,6,4);
     const warp=noise(u+.062*broad,v+.051*broad,13,7);
     const a=u+.023*warp+.005*g,b=v+.047*warp+.012*g;
     const ridge=noise(a,b,21,13);
     const grit=noise(a,b,79,44);
     const mass=broad+.54*warp+.23*ridge+.17*g;
     const edge=abs(ridge+.26*grit+.24*warp+.18*g);
     const crack=ramp(1-edge*8.5);
     const rise=ramp(.49+mass*.96+g*.61);
     const contour=ramp(1-abs(mass+.14*grit)*11);
     tone[k]=255*mix(.57,rise,polar);
     vein[k]=255*polar*min(1,(.57*crack+.51*contour)*(.81+.45*warp+.37*grit));
     field[k]=g*(.82+.15*preserve)+polar*(.083*mass+.056*preserve*crack+.017*grit)
    }
   }
  }
  // Darken enclosed basins and give exposed ridges brighter mineral edges.
  // Bake the local relief once. No extra texture or per-frame allocations.
  if(!swirls)for(let y=2;y<h-2;y++)for(let k=y*w;k<(y+1)*w;k++){
   const x=k%w,l=k+(x<2?w:0)-2,r=k-(x>=w-2?w:0)+2;
   const relief=field[k]-.25*(field[l]+field[r]+field[k-2*w]+field[k+2*w]);
   tone[k]=min(255,max(0,tone[k]+relief*318));
   vein[k]*=.26+.74*ramp(.68-relief*5)
  }
  // Hubble constrained the reflected colour of HD 189733 b to deep blue.
  // https://science.nasa.gov/universe/exoplanets/nasa-hubble-finds-a-true-blue-planet/
  // Its cloud shapes, like the drawn palette of other worlds, remain artwork.
  map.art={tone,vein,variety,accent,phase,base,blue:body.name==='HD 189733 b'}
 }
 // Two endpoints for the mapped reflectance, recomputed per frame so the
 // visual thermal response can evolve through an eccentric orbit. No lag is
 // simulated. Colours are enhanced for visibility rather than calibrated.
 function palette(art,s){
  const {accent:a,variety:v}=art;
  const temp=s.temp||0,cold=temp?ramp((365-temp)/200):0;
  if(art.blue)return [9,37,105,53,142,246];
  if(s.gas){
   const ice=s.group==='neptune'?1:cold*(.44+.53*v);
   const warm=s.hot;
   const low=[mix(103+39*a,26+41*v,ice),mix(62+45*v,71+53*a,ice),mix(49+42*v,135+43*v,ice)];
   const high=[mix(245,124+57*a,ice),mix(189+44*a,198+48*v,ice),mix(143+73*v,243,ice)];
   return low.concat(high).map((c,i)=>mix(c,[124,50,34,240,175,138][i],warm))
  }
  const mineral=[[75,61,58,227,194,159],[77,42,31,228,141,86],[50,52,61,199,183,170],[63,52,53,214,164,130]];
  return mineral[floor(v*4)].map((c,i)=>mix(c,[42,66,94,194,223,242][i],cold*(.56+.43*a)))
 }
 // Approximate the incident spectrum with three samples of a blackbody,
 // relative to sunlight at the same wavelengths. Partially adapt to white
 // and normalize exposure for screen display. Never use this artistic
 // tint to compute temperature, measured colour or a transit depth.
 function sunlight(temp){
  if(!(temp>0&&Number.isFinite(temp)))return [1,1,1];
  const T=min(50000,max(1500,temp));
  const rgb=[620,540,460].map(nm=>{
   const hc=14387769/nm;
   return Math.expm1(hc/5772)/Math.expm1(hc/T)
  });
  const avg=.27*rgb[0]+.61*rgb[1]+.12*rgb[2];
  return rgb.map(value=>.56+.44*sqrt(value/avg))
 }
 // Approximate the integral of clamped cosine over a uniform stellar
 // disk. Width is sin(apparent angular radius) from AU geometry, never
 // the enlarged screen symbols. The polynomial matches the two endpoints
 // and the uniform-disk horizon value 2/(3π). No penumbra for missing data.
 function direct(mu,width){
  if(mu>=width)return mu;
  if(mu<=-width)return 0;
  const x=mu/width,a=1+x,b=1-x*x;
  return width*(.25*a*a-.0377934092*b*b)
 }
 // P (optional, task 032): the body's +Y axis in view coordinates (x right,
 // y down, z to the viewer) when the mesh UVs come from a tilted frame
 // (tours.js planetUV). Latitude then varies along a screen row, so the
 // row constants are recomputed per pixel. Without P: screen-down, as before.
 const LUT=2048,lutS=new Float64Array(LUT+1),lutW=new Float64Array(LUT+1);
 function paint(mesh,map,s,t,phase,light,host,distance,P){
  const {image,normal,c,tile,invCos}=mesh,out=image.data,n=tile.width;
  const {field,width:w,height:h,bands,offset,art}=map;
  const {tone,vein}=art;
  const [r,g,b,R,G,B]=palette(art,s);
  const [red,green,blue]=sunlight(host?.temp);
  const radius=host?.radius;
  const width=radius>0&&distance>radius?radius/distance:0;
  const az=sqrt(max(0,1-phase*phase)),lx=-az*cos(light),ly=-az*sin(light);
  const gas=s.gas,heat=s.heat,hot=s.hot,white=s.white;
  const spin=t*(gas?.36:.22)*art.base;
  const frost=s.temp?ramp((320-s.temp)/143):0;
  const backlit=max(0,-phase);
  const rimPower=gas?(78+s.fluff*62)*(1+.95*backlit*backlit):0;
  const penumbra=.105+.12*s.fluff+width*.55;
  const extra=art.blue?.25:1;
  const motion=sin(2.7*t+art.phase);
  // Bilinearly sample the equirectangular layers. The upper haze changes
  // independently of the slower underlying storm pattern. All advection
  // depends on the supplied film clock, including during a reverse seek.
  const K=LUT,S=P?lutS:null,W=P?lutW:null;
  if(P&&gas)for(let j=0;j<=K;j++){
   const lat=j/K;
   S[j]=.006*sin(lat*bands+offset)*sin(t*3.6+lat*4);
   W[j]=(.006+.007*art.accent)*motion*cos(lat*bands*.68+offset)
  }
  for(let row=0,i=0,k=0;row<n;row++){
   const end=(row+1)*n*4;
   let lat,drift,turn,sec,v,iy,fy,off;
   const at=(lat_,lut)=>{
    lat=lat_;
    let shear,wind;
    if(lut&&gas){
     // Tilted frame: shear and wind from per-frame tables (linear, K bins).
     const f=lat*K,j=min(K-1,floor(f)),q=f-j;
     shear=S[j]+(S[j+1]-S[j])*q;wind=W[j]+(W[j+1]-W[j])*q
    }else{
     shear=gas?.006*sin(lat*bands+offset)*sin(t*3.6+lat*4):0;
     wind=gas?(.006+.007*art.accent)*motion*cos(lat*bands*.68+offset):0
    }
    drift=w*wind+w;turn=((spin+shear)%1+1)%1;
    v=lat*(h-1);iy=min(h-2,floor(v));fy=v-iy;off=iy*w
   };
   at(normal[(row*n+floor(n/2))*5+4]);sec=invCos[row];
   for(;i<end;i+=4,k+=5){
    if(!out[i+3])continue;
    const x=normal[k],y=normal[k+1],z=normal[k+2],limb=1-z;
    // py: sine of the latitude; ex, ey, ez: pole x normal (east, unnormalized).
    let py=y,ex=z,ey=0,ez=-x,pl=ly;
    if(P){
     py=P[0]*x+P[1]*y+P[2]*z;ex=P[1]*z-P[2]*y;ey=P[2]*x-P[0]*z;ez=P[0]*y-P[1]*x;
     pl=P[0]*lx+P[1]*ly+P[2]*phase;
     at(normal[k+4],true);sec=1/sqrt(max(1e-6,1-py*py))
    }
    const incidence=x*lx+y*ly+z*phase,lit=direct(incidence,width);
    const u=(normal[k+3]+turn)*w,ix=floor(u),fx=u-ix;
    const j=off+ix%w,q=off+(ix+1)%w;
    const a=field[j],d=field[q],e=field[j+w],f=field[q+w];
    const grain=mix(mix(a,d,fx),mix(e,f,fx),fy);
    const hue=mix(mix(tone[j],tone[q],fx),mix(tone[j+w],tone[q+w],fx),fy)/255;
    const sample=u+drift,base=floor(sample),fraction=sample-base;
    const l=off+base%w,m=off+(base+1)%w;
    const v0=vein[l],v1=vein[m],v2=vein[l+w],v3=vein[m+w];
    const top=mix(v0,v1,fraction),bottom=mix(v2,v3,fraction);
    const line=mix(top,bottom,fy)/255;
    if(gas){
     // Estimate the shadow of the wispy upper layer using its gradient
     // in the tangent plane. Reuse the bilinear samples for this pass.
     const rise=(P?ex*lx+ey*ly+ez*phase:z*lx-x*phase)*mix(v1-v0,v3-v2,fy)*min(2,sec)+(pl-py*incidence)*(bottom-top);
     const shade=min(.37,max(0,rise)*sec*(.0018+.0016*s.fluff)/(.38+lit+.6*width));
     const haze=line*(.14+.105*art.accent);
     const air=limb*limb*(.22+.78*limb*limb);
     const rim=rimPower*air*ramp((incidence+penumbra)/(penumbra+.09));
     const cloud=ramp((grain+.15)*3.15);
     const amount=(1-.43*heat)*sqrt(lit)*max(.16,.96+grain*.86+haze)*(1-.3*air)*(1-shade);
     const glint=(haze*105+cloud*21)*amount;
     const glow=extra*heat*(.12+white*.14+.77*ramp((incidence+.24)*.92))*(.82+grain*.67)*(.68+.32*z);
     const toneWeight=.16+.73*hue+.12*cloud;
     out[i]=1+red*(mix(r,R,toneWeight)*amount+glint*.85+(.45+.55*hot)*rim)+206*glow;
     out[i+1]=1+green*(mix(g,G,toneWeight)*amount+glint+(.74-.08*hot)*rim)+(64+114*white)*glow;
     out[i+2]=2+blue*(mix(b,B,toneWeight)*amount+glint*1.33+(1-.57*hot)*rim)+(15+119*white)*glow
    }else{
     // Transform the stellar light into the terrain tangent plane. Relief
     // falls into shadow along the terminator rather than glowing in vacuum.
     const east=(P?ex*lx+ey*ly+ez*phase:z*lx-x*phase)*sec,south=(pl-py*incidence)*sec;
     const du=mix(d-a,f-e,fy)*min(2,sec),dv=mix(e-a,f-d,fx);
     const slope=1.74*(east*du+south*dv);
     const rel=(.11*lit+.89*direct(incidence-slope,width))*ramp(lit*36);
     const amount=(1-.62*heat)*sqrt(rel)*max(.28,.94+grain*.95);
     const basin=ramp(.34+grain*1.34+hue*.35);
     const hueWeight=.16+.42*hue+.42*basin;
     const cap=frost*ramp((abs(py)+.21*grain+.22*hue-.64)*4.1);
     const ice=cap*.71+frost*.29*line;
     const day=ramp((incidence+.15)*1.15);
     const melt=ramp((heat*.34-.13-.72*grain-.29*hue+.08*day)*3.8);
     const fissure=line*ramp(1.15-hue*.62+grain*.4);
     const glow=heat*(.28+.92*day)*(.026+1.13*melt+1.88*fissure)*(.58+.42*z);
     out[i]=1+red*mix(mix(r,R,hueWeight),212,ice)*amount+350*glow+heat*lit*27;
     out[i+1]=1+green*mix(mix(g,G,hueWeight),232,ice)*amount+glow*(49+97*glow+24*white);
     out[i+2]=2+blue*mix(mix(b,B,hueWeight),245,ice)*amount+glow*(5+26*glow+40*white)
    }
   }
  }
  c.putImageData(image,0,0);return tile
 }
 return {bake,paint,palette,sunlight}
})();
