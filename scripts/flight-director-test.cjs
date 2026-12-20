const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const scripts=['cinema','orbits','sightlines','geometry','photometry','sight','explorer/planet-physics','explorer/planet-art','explorer/tours','explorer/space-ephemeris','explorer/space-orbits','explorer/flight-director'];
const src=scripts.map(n=>read(n+'.js')).join('\n');
const lib=Function('document','get','clamp',src+';return {Tours,D:FlightDirector,E:SpaceEphemeris}');
const {Tours,D,E}=lib({},async file=>JSON.parse(read(file)),(x,a,b)=>Math.min(b,Math.max(x,a)));
(async()=>{
 await Tours.ready();
 for(const vertical of [false,true]){
  const film=D.showcase(vertical);
  assert(D.validate(film));assert.equal(film.portrait,vertical);
  for(const [i,kind] of ['star','sweep','transit'].entries()){
   const at=t=>D.scene(film,(i+t)/3,film.duration),a=at(.5);
   assert.equal(a.earth,kind==='transit');assert.equal(a.star,kind==='star');
   assert.equal(a.p.name,film.featured[i]);
   for(const t of [0,.9,.02,.65,.1]){
    const s=at(t);
    assert(s.eye.every(Number.isFinite));
    assert(Math.abs(Math.hypot(...s.f)-1)<1e-9);
    assert(Math.abs(s.r.reduce((v,x,i)=>v+x*s.f[i],0))<1e-9)
   }
   assert.deepEqual(at(.5).eye,a.eye);
   if(a.earth)assert(E.sky(a.p,a.days).flux<1)
  }
 }
 const name='TRAPPIST-1',host=Tours.system(name),p=host.plotted[0];
 // A centered follow shot passes through wrap-around at +/- pi.
 const clip={name,frames:[[0,0,0,.001,3.1,0,0,15,0,0,33],[1,0,0,.001,-3.1,0,0,15.01,1,0,33]]};
 assert(D.valid(clip));
 const film=D.build([clip,clip]);assert(D.validate(film));
 const sample=D.scene(film,.25,film.duration);
 const pivot=E.position(p,sample.days);
 assert(Math.abs(sample.a-Math.PI)<1e-8);
 assert(Math.abs(Math.hypot(...sample.eye.map((v,i)=>v-pivot[i]))-.001)<1e-10);
 assert(!D.valid({...clip,frames:clip.frames.slice().reverse()}));
 assert(!D.validate({...film,transition:'bad'}));
 assert(!D.validate({...film,route:['wrong','host']}));
 assert(!D.valid({name,frames:[[NaN],[Infinity]]}));
 console.log('Studio director passed three shot styles, two formats, deterministic seeks, track replay and input validation.')
})().catch(e=>{console.error(e);process.exitCode=1})
