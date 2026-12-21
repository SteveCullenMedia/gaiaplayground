// Opt-in. The worker controls only /explorer/ clients.
const tag='gx-travel-v31',resources=[
 ...['','research.js','research.css','science.js','fits.js','camera.js','workbench.js','astrometry.js','transits.js','windows-0.json','windows-1.json','tess.json','targets.json','field-index.json','fields.bin','example.csv'].map(f=>'/explorer/research/'+f),
 '/explorer/','/explorer/app.webmanifest','/style.css','/studio.css','/observatory.css',
 '/population.js','/app.js','/cinema.js','/orbits.js','/sightlines.js','/sight.js','/photometry.js','/geometry.js','/discovery.js','/sky-math.js','/decode.js',
 ...['host-population.js','host-population.css','studio-sound.css','studio-sound.js','studio-mux.js','flight-director.js','planet-art.js','space-ephemeris.js','space-orbits.js','space-hud.js','space-flight.js','space-hud.css','asterisms.css','asterisms.js','resilience.js','flight-story.js','orbit-correction.js','workspace.css','workspace.js','planet-physics.js','planet-scene.js','star-gl.js','planet-gl.js','stellar-class.js','host-params.js','host-params-hosts.json','host-params-planets.json','tours.js','design.css','astro.js','documentary.js','inspector.js','signals.js','evidence.js','inspector.css','studio.js','observatory.js','earth.js','selection.js','navigation.js','library.js','survey.js','limb-darkening.json'].map(f=>'/explorer/'+f),
 '/Inter_400Regular.ttf','/Inter_700Bold.ttf','/cullen-studios-logo-white.svg','/cullen-studios-mark-white.svg',
 '/low.jpg','/light-4k.jpg','/count-thumb.jpg','/light.jpg','/count.jpg','/sky.bin','/atlas.json','/hosts7.json','/planets.json','/discovery.json',
 '/local6/p0000.bin','/hyg.json','/hyg-0.bin','/hyg-1.bin',...Array.from({length:10},(_,i)=>'/fields/'+i+'.bin')
];
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
let download;
async function installPack(port){
 const id=tag+'-'+Date.now(),cache=await caches.open(id);
 try{
  for(let i=0;i<resources.length;i+=4){
   await Promise.all(resources.slice(i,i+4).map(async key=>{
    const response=await fetch(key,{cache:'reload'});
    if(!response.ok||!key.endsWith('/')&&response.headers.get('content-type')?.includes('text/html'))throw Error(key);
    await cache.put(key,response)
   }));
   port.postMessage({progress:Math.min(i+4,resources.length)+' / '+resources.length+' files'})
  }
  await cache.put('/explorer/ready',new Response('ok'));
  for(const key of await caches.keys())if(key.startsWith('gx-travel-')&&key!==id)await caches.delete(key)
 }catch(e){await caches.delete(id);throw e}
}
self.addEventListener('message',e=>{
 if(e.data!=='download')return;
 const p=e.ports[0];
 download??=installPack(p).finally(()=>download=null);
 e.waitUntil(download.then(()=>p.postMessage({ok:true}),()=>p.postMessage({ok:false})))
});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||!resources.includes(u.pathname))return;
 e.respondWith((async()=>{
  try{const r=await fetch(e.request);if(r.ok)return r}catch{}
  for(const name of (await caches.keys()).filter(n=>n.startsWith('gx-travel-')).reverse()){
   const c=await caches.open(name);
   if(await c.match('/explorer/ready')){const r=await c.match(u.pathname);if(r)return r}
  }
  return Response.error()
 })())
});
