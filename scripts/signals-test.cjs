// Run the shared science panel against the published catalogs, without a browser.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(__dirname+'/../dist/'+n,'utf8');
const data=n=>JSON.parse(read(n));
const context=new Proxy({},{get:()=>function(...a){for(const v of a)if(typeof v==='number')assert(Number.isFinite(v))}});
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.style={}}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(n,v){this[n]=v}
 showModal(){this.open=true}
 close(){this.open=false}
 remove(){}
 getContext(){return context}
 getBoundingClientRect(){return {width:880,left:0}}
 setPointerCapture(){}
 all(){return [this,...this.children.flatMap(e=>e.all())]}
}
const document={body:new Element('body'),createElement:t=>new Element(t),createTextNode:s=>Object.assign(new Element('text'),{textContent:s})};
let last;
const window={Desk:{target:(...args)=>last=args}};
const env={document,window,URL,console,fetch:async url=>({ok:true,json:()=>data(url.slice(1))})};
const code=['orbits.js','sightlines.js','geometry.js','sight.js','photometry.js','explorer/evidence.js','explorer/signals.js','explorer/planet-physics.js','explorer/inspector.js'].map(read).join('\n');
const {Evidence,Signals,Orbits,PlanetPhysics,TargetInspector}=vm.runInNewContext(code+';({Evidence,Signals,Orbits,PlanetPhysics,TargetInspector})',env);
const planets=data('planets.json'),hosts=data('hosts7.json'),tess=data('explorer/research/tess.json');
const system=n=>Orbits.system(hosts.find(h=>h.planets.includes(n)),planets);
const planet=n=>system(n).planets.find(p=>p.name===n);
const panel=async(name,cycle)=>{
 await TargetInspector.open(name,null,cycle);await new Promise(r=>setImmediate(r));
 const nodes=document.body.all();assert(!nodes.some(x=>x.textContent?.includes('Catalog unavailable')));
 return nodes
};
(async()=>{
 const entries=Object.entries(Evidence);assert.equal(entries.length,17);
 for(const [name,record] of entries){
  const p=planet(name);assert(p.a>0);
  assert(record.short.length<=65&&record.credit&&record.interpretation&&record.observation&&record.art);
  const nodes=await panel(name);
  assert(nodes.some(n=>n.textContent===record.title),name);
  assert(nodes.some(n=>n.href===record.source&&n.target==='_blank'&&n.href.startsWith('https://')),name);
  assert.equal(PlanetPhysics.profile(p).story,record)
 }
 const p=planet('HD 80606 b'),swing=Signals.swing(p);
 assert(Math.abs(swing[360][1]-PlanetPhysics.profile(p).ratio)<1e-8);
 assert.equal(swing[0][1],1);assert.equal(swing[720][1],1);
 assert(swing.every(([t,v],i)=>Number.isFinite(v)&&(!i||t>swing[i-1][0])));
 const slider=(await panel(p.name)).find(n=>n.tag==='input');
 slider.value='0';slider.oninput();assert.match(slider['aria-valuetext'],/1× the starlight/);
 const entriesWithData=Object.entries(tess).filter(([,v])=>v.cycles?.length);
 let comparisons=0;
 for(const [name,info] of entriesWithData){
  const cycle=info.cycles.at(-1),nodes=await panel(name,cycle);
  const label=nodes.find(n=>n.textContent==='Analyze this visit in Research');
  if(!label){assert(!nodes.some(n=>n.textContent?.includes('measurements unavailable')));continue}
  assert(nodes.some(n=>n.textContent?.includes('Cycle '+cycle)),name);
  const graph=nodes.filter(n=>n.tag==='canvas').at(-1);
  graph.onpointerdown({clientX:132});
  const row=data('explorer/research/windows-'+info.part+'.json')[name].find(v=>v.cycle===cycle).rows[0];
  assert(nodes.some(n=>n.tag==='output'&&n.textContent.includes('TESS '+row[1].toFixed(3)+'%')),name);
  label.onclick();assert.deepEqual(last,[name,'&cycle='+cycle+'&tab=light&archive=1']);
  comparisons++
 }
 assert.equal(comparisons,33);console.log('Verified 16 observation sources, eccentric irradiation and '+comparisons+' TESS comparisons with visit-specific Research links.');
})().catch(e=>{console.error(e);process.exitCode=1});
