// Run the shipped controls and chart against the first production Gaia page.
// Browser rendering is stubbed. The catalog, data decoder and predicates run unmodified.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f));
const noop=()=>{},canvas=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
function element(){
 return {style:{setProperty:noop},classList:{add:noop,toggle:noop,remove:noop,contains:()=>false},
  getContext:()=>canvas,setAttribute:noop,addEventListener:noop,setPointerCapture:noop,firstChild:{after:noop},
  getBoundingClientRect:()=>({left:0,top:0,width:290,height:260}),value:'1',min:0,max:100,
  children:[],append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},
  click(){this.onclick?.()},before:noop,after:noop}
}
const els=new Map(),document={createElement:element,querySelectorAll:()=>[],addEventListener:noop,
 getElementById(k){if(!els.has(k))els.set(k,element());return els.get(k)}};
const ctx=vm.createContext({console,performance,atob,Blob,DecompressionStream,Response,URLSearchParams,assert,
 document,window:{addEventListener:noop},innerWidth:1024,innerHeight:768,devicePixelRatio:2,
 location:{hash:'',search:''},setTimeout:noop,clearTimeout:noop,
 fixture:JSON.parse(read('hosts7.json')),bytes:read('local6/p0000.bin'),
 fetch:async name=>({ok:true,json:async()=>JSON.parse(read(name))})});
const run=(s,file='host-test')=>vm.runInContext(String(s),ctx,{displayErrors:false,filename:file});
async function test(){
 const app=String(read('app.js'));
 run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')),'app.js');
 run(read('population.js'),'population.js');
 await run(`(async()=>{
  const a=await unpackLocal(bytes,150000,0);
  live.push(makePage(a,150000,0))
 })()`);
 run(`
  hostData=fixture;hostLookup=new Map(hostData.filter(h=>h.v).map(h=>[h.gi,h]));
  mode=1;previewStars=false;starCount=150000;hostRadius=2283;hostMode=hostSolo=true;
  $('discBox').hidden=true;updateHosts();
  function selectLayer(id){$('discMode').onchange({target:{value:id}})}
  function setControl(id,value){$(id).value=String(value);$(id).onchange()}
 `);
 run(read('discovery.js'),'discovery.js');
 // With no Explorer extension the original Playground behavior remains intact.
 run(`selectLayer(1);assert.equal(hostSolo,false);assert.equal(hostSubset.length,3333);
  hostMode=false;hostRadius=100;selectLayer(4);location.search='?discover=4&hosts=2283&only=1'`);
 run(require('./url-module.cjs').source,'explorer-url.js');
 run(read('explorer/host-population.js'),'host-population.js');
 run(`$('discOpen').click()`);
 await new Promise(setImmediate);
 run(`
  const page=live[0],linkedHosts=hostData.filter(h=>h.gi<starCount&&h.id===String(page.ids[h.gi]));
  assert.equal(linkedHosts.length,681);
  assert.equal(hostRadius,2283);assert(hostSolo&&hostMode);
  assert.equal(hostSubset.map(h=>h.name).join(),'kap And');
  function compare(){
   const expected=linkedHosts.filter(h=>h.d<=hostRadius&&h.planets.length>=hostMin&&Population.test(population,page.s,page.v,h.gi,hrBox));
   assert.equal(hostSubset.map(h=>h.id).join(),expected.map(h=>h.id).join());
   assert.equal($('groupDisplay').value,'only');assert(hostSolo&&hostMode)
  }
  setControl('groupDisplay','only');
  const counts=[];
  for(let i=1;i<=7;i++){selectLayer(i);compare();counts.push(hostSubset.length)}
  console.log('Preset host counts, 150k sample / 2,283 ly:',counts.join(', '));
  assert($('groupCoverage').textContent.includes('681 hosts checked'));
  assert($('groupCoverage').textContent.includes('1,827 outside sample'));
  assert($('groupCoverage').textContent.includes('825 without a verified Gaia match'));
  const chart=$('hrChart');
  chart.onpointerdown({pointerId:1,clientX:40,clientY:26});
  chart.onpointerup({pointerId:1,clientX:263,clientY:217});
  assert.equal(population,8);compare();assert(hostSubset.length>0);
  setControl('groupRadius',100);setControl('groupPlanets',2);compare();
  assert(hostSubset.length>0);
  const before=hostSubset.length;
  setControl('groupDisplay','both');assert(!hostSolo);assert.equal(hostSubset.length,before);
  setControl('groupDisplay','only');year=100;updateHosts();compare();
  const changed=hostSubset[0],id=changed.id;
  changed.id='wrong';updateHosts();assert(!hostSubset.includes(changed));changed.id=id;
  previewStars=true;updateHosts();assert.equal(hostSubset.length,0);previewStars=false;
  updateHosts();compare();
  window.HostPopulation.capture(page);
  page.s=page.v=page.raw=null;
  updateHosts();assert.equal(hostSubset.length,before);
  $('discClear').click();assert.equal(population,0);assert(hostSolo);
  year=0;updateHosts();
  assert.equal(hostSubset.length,hostData.filter(h=>h.d<=100&&h.planets.length>=2).length);
  console.log('Verified arbitrary chart selection, host controls, ID checks, preview, compact pages and unfiltered restoration.')
 `)
}
test().catch(e=>{console.error(e);process.exitCode=1});
