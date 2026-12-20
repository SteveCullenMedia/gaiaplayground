// Run from the repository root with node scripts/asterisms-test.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync('dist/'+file,'utf8'),app=read('app.js');
const raw=Buffer.concat([0,1].map(i=>fs.readFileSync('dist/hyg-'+i+'.bin')));
const names=JSON.parse(read('hyg.json')).names;
const paths=JSON.parse(read('explorer/earth.js').split('const patterns=')[1].split(';')[0]);
const hip=i=>raw.readUInt32LE(i*36+32);
const noop=()=>{},nodes=new Map();
function element(){
 return {set id(v){nodes.set(v,this)},children:[],classList:{add:noop},setAttribute:noop,addEventListener:noop,prepend:noop,
  append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},
  showModal(){this.open=true},close(){this.open=false},dataset:{scene:'space'}}
}
const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
const ctx=new Proxy({measureText:s=>({width:s.length*7})},{get:(o,k)=>o[k]||noop});
const env=vm.createContext({window:{},document:{body:element(),createElement:element},$,put:(id,s)=>$(id).textContent=s,
 W:390,H:844,mode:1,dist:20,yaw:0,pitch:0,bank:0,lens:1,year:0,hostMode:false,record:false,stillShot:false,dirty:false,
 wideOrbit:false,base:[0,0,0],tier:0,tiers:[{radius:110}],ctx,cinema:{},observatory:{},pick:noop,zoomAt:noop,on:noop,
 stop:noop,note:noop,clearPick:noop,pauseMotion:noop,changeCenter:noop,resetFlight:noop,picked:null,
 clamp:(x,a,b)=>Math.min(b,Math.max(x,a)),centerAt:o=>o.hyg.p,centerName:o=>o.hyg.name,
 StarLink:{valid:r=>r?.catalog==='hyg'&&Number.isInteger(r.key)&&r.key>=0&&r.key<25570,
  ref:o=>o?{catalog:'hyg',key:o.hyg.h}:null,same:(r,s)=>r.key===s?.key,
  resolve:async r=>({hyg:{h:r.key,name:names[r.key]||'HIP '+hip(r.key),p:point(r.key)}})}
});
vm.runInContext([app.match(/^const skyMatrix=.*$/m)[0],app.match(/^const buffer=document.*$/m)[0],
 app.slice(app.indexOf('function proj3()'),app.indexOf('function draw3()')),read('explorer/asterisms.js')].join('\n'),env);
const rot=vm.runInContext('skyMatrix',env);
function point(i){
 const v=j=>raw.readFloatLE(i*36+j*4);
 return rot.map(row=>row.reduce((a,b,j)=>a+b*(v(j)+17.5*v(j+3)),0))
}
const a=env.window.Asterisms,project=()=>vm.runInContext('proj3()',env);
(async()=>{
 const titles=$('msFigure').children.map(el=>el.textContent);
 assert.equal(titles.length,13);
 const figures=vm.runInContext(read('explorer/asterisms.js').match(/const figures=(new Map\([\s\S]*?\));/)[1],env);
 const used=[];
 for(const [title,rows] of figures){
  for(const ids of rows)used.push(Array.from(ids,hip));
  for(const [w,h] of [[390,844],[844,390],[820,1080],[1366,900]]){
   env.W=w;env.H=h;
   assert.equal(await a.show(title),true);
   const snapshot=a.save();
   assert.ok(a.valid(snapshot));
   for(const r of snapshot.refs){
    const [x,y]=project().project(point(r.key));
    assert.ok(x>0&&x<w&&y>0&&y<h,title+' point outside frame')
   }
   a.draw();
   a.clear();assert.equal(a.save(),null);
   assert.ok(await a.restore(snapshot));
   assert.equal(a.valid({...snapshot,anchor:-1}),false);
   assert.equal(a.valid({...snapshot,refs:snapshot.refs.map(r=>({...r,point:{}}))}),false);
   assert.equal(a.valid({...snapshot,refs:snapshot.refs.slice(1)}),false)
  }
 }
 assert.deepEqual([...new Set(used.map(String))].sort(),paths.map(String).sort());
 assert.ok(await a.show('belt'));
 assert.deepEqual(Array.from(a.save().refs,r=>names[r.key]),['Mintaka','Alnilam','Alnitak']);
 $('measureAngle').onclick();assert.ok(Math.hypot(...project().eye)<1e-6);
 const solar=a.save();assert.equal(solar.fromSun,true);
 const belt=solar.refs.map(r=>project().project(point(r.key)));
 assert.ok(Math.hypot(belt[0][0]-belt[2][0],belt[0][1]-belt[2][1])>150);
 a.clear();assert.equal(env.lens,1);await a.restore(solar);assert.ok(env.lens>1);
 $('measureAngle').onclick();const initial=env.dist;env.zoomAt(1.1);assert.ok(env.dist>initial);
 a.clear();
 for(const key of [32,30])a.button(await env.StarLink.resolve({key})).onclick();
 assert.equal(a.save().refs.length,2);
 assert.equal($('msRows').children.length,2);
 const separation=Math.hypot(...point(32).map((v,i)=>v-point(30)[i]))*3.26156;
 assert.ok(separation>1200&&separation<1300);
 assert.equal($('msRows').children[1].children[0].children[1].textContent,separation.toLocaleString('en-US',{maximumFractionDigits:1})+' ly');
 $('msRows').children[1].children[0].onclick();assert.equal(a.save().anchor,1);
 $('msRows').children[0].children[1].onclick();assert.equal(a.save().anchor,0);
 const pending=a.show('Orion');a.clear();await pending;assert.equal(a.save(),null);
 console.log('Validated 13 HYG figures against Earth HIP paths, 52 camera fits, Sun viewpoint, zoom, selection distances and restore.')
})().catch(e=>{console.error(e);process.exitCode=1});
