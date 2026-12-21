// Validate the projected shot with the real camera and catalog, including
// portrait exports and saved Gaia positions beyond the active GPU sample.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const app=read('app.js'),raw=Buffer.concat([0,1].map(n=>fs.readFileSync(path.join(__dirname,'../dist/hyg-'+n+'.bin'))));
const names=JSON.parse(read('hyg.json')).names;
function hyg(i){
 const value=j=>raw.readFloatLE(i*36+j*4);
 const column=n=>skyMatrix.map(r=>r.reduce((sum,v,j)=>sum+v*value(n+j),0));
 const v=column(3),p=column(0).map((x,j)=>x+17.5*v[j]);
 return {h:i,name:names[i],p,v,color:value(7)}
}
let draws=[],labels=[],depth=0;
const paint=new Proxy({
 save(){depth++},restore(){depth--},measureText(name){return {width:10*name.length}},
 arc(x,y,r){draws.push([x,y,r])},fillText(name){labels.push(name)},
 createRadialGradient(){return {addColorStop(){}}}
},{get:(o,k)=>o[k]??(()=>{})});
const ctx={StarLink:{valid:r=>r&&r.key>=0,resolve:async r=>r.catalog==='hyg'&&names[r.key]?{hyg:hyg(r.key)}:
 r.point?{gaia:r}:null},centerName:o=>o.hyg?.name||o.gaia.point.id,clamp:(x,l,h)=>Math.min(h,Math.max(x,l)),
 Tours:{sun(c,p,x,y,r){draws.push([x,y,r])}},document:{createElement:()=>({})}};
const {Cinema,FlightStory,proj3,skyMatrix}=vm.runInNewContext([
 app.match(/^const skyMatrix=.*$/m)[0],app.match(/^const buffer=document.*$/m)[0],
 app.slice(app.indexOf('function proj3()'),app.indexOf('function draw3()')),
 read('cinema.js'),read('explorer/stellar-class.js'),read('explorer/flight-story.js'),';({Cinema,FlightStory,proj3,skyMatrix})'
].join('\n'),ctx);
const rad=Math.PI/180;
function frame(film,t,w,h){
 const k=Cinema.sample(film.keys,t);
 for(const key of Cinema.channels)assert.ok(Number.isFinite(k[key]));
 assert.ok(k.distance>.05&&Math.abs(k.bank)<=90);
 Object.assign(ctx,{W:w,H:h,yaw:k.yaw*rad,pitch:k.pitch*rad,dist:k.distance,base:[k.x,k.y,k.z],bank:k.bank*rad,
  lens:.5/(.92*Math.tan(k.fov*rad/2)),year:k.year});
 draws=[];labels=[];FlightStory.render(paint,w,h,film.point,t,true);
 assert.equal(depth,0);assert.ok(draws.length);
 const coord=proj3().project(film.point.p.map((v,i)=>v+film.point.v[i]*k.year));
 for(const [x,y,r] of draws){
  assert.ok(Math.hypot(x-coord[0],y-coord[1])<1e-6);
  assert.ok(x>r&&x<w-r&&y>r&&y<h-r-155,'Framing '+[film.name,t,w,h,x,y,r])
 }
 return draws[0]
}
(async()=>{
 const refs=[32,0,9].map(key=>({catalog:'hyg',key})).filter(r=>names[r.key]);
 for(const [i,p] of [[11,87,-115],[0,-1.25,0],[0,2,0],[18000,-28000,9500]].entries()){
  refs.push({catalog:'gaia',key:29999999-i,point:{id:'12345678987654321'+i,temp:4900,p,v:[.001,.0001,0]}})
 }
 for(const ref of refs){
  const film=await FlightStory.create(ref);
  assert.ok(FlightStory.valid(film.point));assert.equal(film.keys.length,6);
  assert.equal(FlightStory.valid({...film.point,p:[Infinity,0,0]}),false);
  assert.equal(FlightStory.valid({...film.point,v:[2,3]}),false);
  assert.ok(!film.route&&!film.documentary);
  assert.equal(film.point.temp,ref.point?.temp||0);
  for(const [w,h] of [[1280,720],[720,1280],[720,720]]){
   let prev,largest=0;
   for(let i=0;i<=450;i++){
    const v=frame(film,i/450,w,h);
    if(!i)assert.ok(labels.includes('Sun')&&labels.includes(film.point.name));
    if(prev){
     assert.ok(Math.hypot(v[0]-prev[0],v[1]-prev[1])<10,'position jump '+[film.name,i,v,prev]);
     assert.ok(Math.abs(v[2]-prev[2])<8,'radius jump '+[film.name,i,v,prev])
    }
    largest=Math.max(largest,v[2]);prev=v
   }
   assert.ok(largest>140);
   const mid=frame(film,.72,w,h);frame(film,.19,w,h);assert.deepEqual(frame(film,.72,w,h),mid)
  }
  const edit=JSON.parse(JSON.stringify(film));
  edit.keys[3].year=10;edit.keys[3].fov=67;
  frame(edit,edit.keys[3].t,720,1280)
 }
 assert.equal(await FlightStory.create({catalog:'hyg',key:99999}),null);
 console.log('Single-star flybys verified at 30 fps across '+refs.length+' targets in landscape, square and portrait including custom keys.')
})().catch(e=>{console.error(e);process.exitCode=1});
