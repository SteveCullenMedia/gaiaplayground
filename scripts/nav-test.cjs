// Use the production history handlers, with a browser stack and camera fixture.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nav=fs.readFileSync('dist/explorer/navigation.js','utf8');
// workspace.js reads the link through the production ExplorerURL module.
const source=nav.slice(nav.indexOf('// ExplorerURL begin'),nav.indexOf('// ExplorerURL end'))+'\n'+fs.readFileSync('dist/explorer/workspace.js','utf8');
function check(storage){
 const entries=[null],data=new Map(),idle=()=>{},events={},buttons={};
 const $=id=>buttons[id]??={classList:{add:idle},setAttribute:idle,addEventListener:idle,close:idle};
 let pos=0,start,view={kind:'space',title:'Alnitak · Distance from Sun',dist:1546};
 function pop(n){pos+=n;events.popstate({state:entries[pos]})}
 const history={get state(){return entries[pos]},replaceState(a){entries[pos]=a},
  pushState(a){entries.splice(++pos,Infinity,a)},back(){pop(-1)},forward(){pop(1)}};
 const Explorer={last:new Map(),top:()=>view.kind,snapshot:()=>structuredClone(view),remember:idle,
   go(k,a){assert.equal(a.kind,k);view=structuredClone(a)}};
 function boot(reload){
  const env={history,Explorer,location:{search:''},URLSearchParams,document:{body:{dataset:{}}},
   ui:{},cinema:{},observatory:{},record:false,anim:null,$,setInterval:idle,
   addEventListener:(k,fn)=>events[k]=fn,queueMicrotask:fn=>start=fn,
   performance:{getEntriesByType:()=>[{type:reload?'reload':'navigate'}]},
   sessionStorage:{getItem:k=>data.get(k),setItem(k,v){if(!storage)throw Error('blocked');data.set(k,v)}}};
  env.window=env;vm.runInNewContext(source,env);start();return env.Desk
 }
 return (async()=>{
  let desk=boot(false);
  assert.ok($('xBack').disabled&&$('xNext').hidden);
  desk.move(()=>view={kind:'space',title:'Alnitak · Orbit',dist:3});
  desk.move(()=>view={kind:'space',title:'Sun',dist:310});
  assert.equal(desk.recent().length,2);
  assert.match($('xBack').title,/Orbit/);
  $('xBack').onclick();await Promise.resolve();
  assert.equal(view.dist,3);assert.equal($('xNext').hidden,false);
  if(storage){
   view=null;desk=boot(true);await Promise.resolve();
   assert.equal(view.dist,3);assert.match($('xNext').title,/Sun/);
  }
  $('xNext').onclick();await Promise.resolve();
  assert.equal(view.dist,310);assert.equal($('xNext').hidden,true);
  for(let i=0;i<2;i++){$('xBack').onclick();await Promise.resolve()}
  assert.equal(view.dist,1546);assert.ok($('xBack').disabled);
  desk.move(()=>view={kind:'space',title:'Orion',dist:900});
  assert.equal(entries.length,2);assert.ok($('xNext').hidden);
  desk.recent()[0].open();assert.equal(view.dist,1546)
 })()
}
Promise.all([check(true),check(false)]).then(()=>console.log('Camera Back, Forward, reload, recent views, branching and blocked storage passed.'));
