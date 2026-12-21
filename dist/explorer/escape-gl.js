'use strict';
// GPU escaping atmospheres and dust tails (task 025) on the StarGL context.
// Same opt-in flag as star-gl.js and planet-gl.js (?gl=1 or
// localStorage['gaia.gl']='1'). The fragment shader is a line-by-line port
// of PlanetPhysics.field(): CPU and GPU evaluate one column-density field,
// the GPU on a finer tile. Geometry comes from PlanetPhysics.layout() (the
// measured shapes, docs/design/ESCAPE.md). Pure function of its inputs (no
// clock reads), so Studio frames repeat. Drawn after photometry and never
// part of it. Any failure returns null and PlanetPhysics keeps the CPU
// raster for the rest of the session.
const EscapeGL=(()=>{
 let state=typeof StarGL!=='undefined'&&StarGL.active()?'idle':'off',reason=state==='off'?'flag off':'';
 let gl=null,canvas=null,program=null,slot=null,checked=false;
 const VERTEX=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
 const FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 pts[32];
uniform vec4 box[2];
uniform ivec2 count;
uniform vec4 env;
uniform vec3 tint;
uniform vec4 look;
uniform float size;
out vec4 colour;
void main(){
 vec2 q=vec2(gl_FragCoord.x,size-gl_FragCoord.y);
 vec2 d0=q-env.xy;
 float dens=env.w*exp(-dot(d0,d0)/(env.z*env.z*.9));
 for(int k=0;k<2;k++){
  int n=k==0?count.x:count.y;
  if(n<2||q.x<box[k].x||q.y<box[k].y||q.x>box[k].z||q.y>box[k].w)continue;
  float best=1e9,bu=0.,bd=0.,side=0.;
  for(int i=0;i<15;i++){
   if(i>=n-1)break;
   vec4 A=pts[k*16+i],B=pts[k*16+i+1];
   vec2 ab=B.xy-A.xy;
   float l2=max(dot(ab,ab),1e-6);
   float h=clamp(dot(q-A.xy,ab)/l2,0.,1.);
   vec2 d=q-A.xy-ab*h;
   float w=A.z+(B.z-A.z)*h;
   float s=dot(d,d)/(w*w);
   if(s<best){best=s;bu=(float(i)+h)/float(n-1);bd=A.w+(B.w-A.w)*h;side=(ab.x*d.y-ab.y*d.x)/(sqrt(l2)*w+1e-6);}
  }
  if(best<12.){
   float streak=.72+.28*sin(6.283185307179586*(bu*look.z-look.x)+look.y);
   float fil=.8+.2*sin(side*7.+bu*11.+look.y*1.7);
   dens+=bd*exp(-best)*streak*fil;
  }
 }
 float a=1.-exp(-dens*look.w);
 colour=vec4(tint/255.*a,a);
}`;
 function fail(why,error){
  if(state==='failed')return null;
  state='failed';reason=why;
  try{console.warn('EscapeGL: using the CPU outflow raster for this session ('+why+')',error?.message||'')}catch{}
  gl=null;program=null;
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
  for(const n of ['pts','box','count','env','tint','look','size'])slot[n]=gl.getUniformLocation(program,n);
  state='ready';reason='';
  return true
 }
 // Render one outflow tile from PlanetPhysics.prepare() (n x n, square like the planet tiles, so the
 // shared canvas keeps the shape planet-gl.js expects) and return the canvas
 // for an immediate drawImage. Null means: use the CPU raster.
 function draw(u){
  if(state==='off'||state==='failed')return null;
  try{
   if(state==='idle'&&!init())return null;
   if(gl.isContextLost())return fail('context lost');
   const n=u?.size;
   if(!(n>0))return null;
   if(canvas.width!==n||canvas.height!==n){canvas.width=n;canvas.height=n}
   gl.viewport(0,0,n,n);
   gl.useProgram(program);
   gl.uniform4fv(slot.pts,u.pts);gl.uniform4fv(slot.box,u.box);gl.uniform2i(slot.count,u.count[0],u.count[1]);
   gl.uniform4fv(slot.env,u.env);gl.uniform3fv(slot.tint,u.tint);gl.uniform4fv(slot.look,u.look);gl.uniform1f(slot.size,n);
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
  status:()=>({state,reason,size:canvas?.width||0}),
  draw
 }
})();
