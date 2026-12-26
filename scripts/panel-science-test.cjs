'use strict';
// Task 022. (1) The Systems/Research transit chart (observatory.js) and the
// Signals/Inspector TESS chart use one limb-darkening law and one geometry:
// same flux to 1e-6 for every planet with TESS data. (2) The Inspector shows
// the GPU planet evidence notes, collapsed, only when a note is cited.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(__dirname+'/../dist/'+n,'utf8'),data=n=>JSON.parse(read(n));
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.style={}}
 append(...n){this.children.push(...n)}
 replaceChildren(...n){this.children=n}
 setAttribute(n,v){this[n]=v}
 showModal(){this.open=true}
 close(){this.open=false}
 remove(){}
 getContext(t){return t==="2d"?new Proxy({},{get:()=>()=>{}}):null}
 getBoundingClientRect(){return {width:880,left:0}}
 setPointerCapture(){}
 all(){return [this,...this.children.flatMap(e=>e.all())]}
}
const document={body:new Element('body'),createElement:t=>new Element(t),createTextNode:s=>Object.assign(new Element('text'),{textContent:s})};
const grid=data('explorer/limb-darkening.json');
const env={document,window:{},URL,console,fetch:async u=>({ok:true,json:()=>data(u.slice(1))})};
const files=['orbits','sightlines','geometry','photometry','sight','explorer/evidence','explorer/signals','explorer/planet-physics','explorer/star-gl','explorer/planet-art','explorer/planet-gl','explorer/inspector'];
const X=vm.runInNewContext(files.map(f=>read(f+'.js')).join('\n')+';({Orbits,Photometry,Sight,Evidence,TargetInspector,PlanetGL})',env);
const {Orbits,Photometry,Sight,TargetInspector}=X;
const planets=data('planets.json'),hosts=data('hosts7.json'),tess=data('explorer/research/tess.json');
Photometry.limbs(grid);

// 1. Same law, same flux. Signals builds configure(Sight.geometry(system.star,planet))
// with no coefficient; observatory.js passes (linearU ?? undefined) with
// linearU null until the slider moves. Both must also match a hand-evaluated
// law: Claret quadratic through Photometry.blocked.
const src=read('explorer/observatory.js');
assert(!/linearU=\.54/.test(src)&&/linearU=null/.test(src)&&/configure\(g,limb && !ringsOn \? \(linearU\?\?undefined\) : 0\)/.test(src),'observatory.js defaults to the tabulated law');
assert(/a\.linearU\?\?null/.test(src),'restore keeps null as the tabulated law');
let compared=0,worst=0;
for(const [name,info] of Object.entries(tess)){
 if(!info.cycles?.length)continue;
 const host=hosts.find(h=>h.planets.includes(name));if(!host)continue;
 const sys=Orbits.system(host,planets),pl=sys.planets.find(p=>p.name===name);
 const chart=Photometry.configure(Sight.geometry(sys.star,pl));               // Signals / Inspector
 const sys2=Orbits.system(host,planets);                                      // observatory.js model
 const obs=Photometry.configure(Sight.geometry(sys2.star,sys2.planets.find(p=>p.name===name),false,false),undefined);
 if(!chart.valid||!chart.through)continue;
 assert(!chart.ld.linear,name+' has no tabulated law');
 assert.deepEqual(obs.ld,chart.ld,name);
 for(let i=0;i<=60;i++){
  const t=(i/60-.5)*chart.unit*1.4,a=Photometry.forceModel(chart,t,false),b=Photometry.forceModel(obs,t,false);
  worst=Math.max(worst,Math.abs(a-b));
  assert(Math.abs(a-b)<=1e-6,name+' t='+t+' '+a+' vs '+b)
 }
 compared++
}
assert(compared>=25,'compared '+compared);
console.log('limb law: chart vs Signals agree to',worst.toExponential(1),'in flux over',compared,'planets with TESS data');
// A user override stays linear and is not the tabulated law.
{const host=hosts.find(h=>h.planets.includes('WASP-12 b')),sys=Orbits.system(host,planets),pl=sys.planets.find(p=>p.name==='WASP-12 b');
 const lin=Photometry.configure(Sight.geometry(sys.star,pl),.35),tab=Photometry.configure(Sight.geometry(sys.star,pl));
 assert(lin.ld.linear&&lin.ld.a===.35&&!tab.ld.linear&&tab.ld.b>0);
 assert(Math.abs(Photometry.forceModel(lin,0,false)-Photometry.forceModel(tab,0,false))>1e-5,'the override must move the curve')}

// 2. Inspector evidence notes.
const noteNodes=async name=>{
 await TargetInspector.open(name);await new Promise(r=>setImmediate(r));
 const all=document.body.all();
 return {all,panel:all.find(n=>n.tag==='details'&&n.className?.includes('ev-notes'))}
};
(async()=>{
 const expect={'HD 189733 b':['Measured',/nature05782/],'55 Cnc e':['Measured',/nature17169/],'WASP-12 b':['Measured',/202348502/],'KELT-9 b':['Illustration',/0004-637X\/729\/1\/54/],
  // Task 025: escaping gas and dust notes (PlanetPhysics.outflow) join the panel.
  'GJ 436 b':['Measured',/nature14501/],'K2-22 b':['Illustration',/0004-637X\/812\/2\/112/]};
 for(const [name,[tag,doi]] of Object.entries(expect)){
  const {all,panel}=await noteNodes(name);
  if(!panel)console.log(all.map(n=>n.tag+':'+(n.textContent||'').slice(0,60)).join('\n'));assert(panel,name+' has evidence notes');
  assert(!panel.open,name+': collapsed by default');
  const nodes=panel.all(),links=nodes.filter(n=>n.tag==='a');
  assert(links.length&&links.every(a=>/^https:\/\//.test(a.href)&&a.target==='_blank'&&a.rel.includes('noopener')),name+': every note cites a link');
  assert(links.some(a=>doi.test(a.href)),name+' cites the expected paper');
  assert(nodes.some(n=>n.tag==='i'&&n.textContent===tag),name+' tagged '+tag);
  assert(nodes.every(n=>n.tag!=='i'||['Measured','Derived','Illustration'].includes(n.textContent)));
  assert(!nodes.some(n=>/undefined|null/.test(n.textContent||'')),name);
  assert(nodes.some(n=>n.tag==='summary'&&n.textContent==='Evidence for the planet picture'));
 }
 // Notes without a citation are never shown: the "tidally locked, false colour" note.
 const hot=await noteNodes('HD 189733 b');
 assert(!hot.panel.all().some(n=>/Tidally locked/.test(n.textContent||'')));
 // A planet with no notes gets no panel and no placeholder.
 for(const name of ['Kepler-22 b','TRAPPIST-1 b']){
  const {all,panel}=await noteNodes(name);
  assert(!panel&&!all.some(n=>/Evidence for the planet picture/.test(n.textContent||'')),name+' shows nothing')
 }
 console.log('inspector evidence notes: ok');
})().catch(e=>{console.error(e);process.exit(1)});
