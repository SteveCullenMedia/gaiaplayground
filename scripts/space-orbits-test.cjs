// Exercise the production Space projection with the shipped planetary catalog.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const source=['orbits.js','explorer/planet-physics.js','explorer/space-orbits.js'].map(read).join('\n');
const depths=[],labels=[],segments=[];
let saves=0;
const finite=(...a)=>assert(a.every(Number.isFinite),'finite canvas coordinates');
const clear=()=>{depths.length=labels.length=segments.length=0};
const c={
 globalAlpha:1,save(){saves++},restore(){saves--},beginPath(){},stroke(){},arc:finite,
 measureText(t){return {width:t.length*7}},fillText:t=>labels.push(t),strokeText(){},
 moveTo(x,y){finite(x,y);this.at=[x,y]},lineTo(x,y){finite(x,y);segments.push([...this.at,x,y])}
};
const world=(ctx,p,...nums)=>{
 depths.push(p.name);finite(...nums.filter(n=>n!=null));
 assert(nums[2]>0);
 if(!p.star)assert(Math.abs(nums[4])<=1)
};
const {Orbits,S}=Function('Tours',source+';return {Orbits,S:SpaceOrbits}')({sun:world,world});
const hosts=JSON.parse(read('hosts7.json')),catalog=JSON.parse(read('planets.json'));
const get=name=>Orbits.system(hosts.find(h=>h.name===name),catalog);
function view(m,yaw,pitch,distance=S.range(m),pivot=[0,0,0]){
 const {sin,cos}=Math;
 const f=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
 const r=[cos(yaw),0,-sin(yaw)],u=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)];
 return {w:1024,h:768,eye:pivot.map((x,i)=>x-f[i]*distance),f,r,u,scale:700,days:0,effects:false,labels:true}
}
let count=0;
for(const host of hosts){
 const m=Orbits.system(host,catalog);
 assert(S.range(m)>0&&Number.isFinite(S.range(m)));
 assert.deepEqual(S.position(m.star,12),[0,0,0]);
 for(const p of m.plotted){
  count++;
  const [x,y,z]=S.position(p,-32.17);
  const d=Math.hypot(x,z);
  assert.equal(y,0);
  assert(d>=p.a*(1-p.ecc)-1e-8&&d<=p.a*(1+p.ecc)+1e-8);
  const t=S.position(p,-32.17+(p.period||10));
  assert(Math.hypot(t[0]-x,t[2]-z)<1e-8);
 }
}
assert.equal(count,4510);
for(const name of ['TRAPPIST-1','GJ 436','55 Cnc','HD 80606']){
 const m=get(name),p=m.plotted[0],pivot=S.position(p,0);
 for(const pitch of [-1.4,-.4,0,.88,1.5]){
  for(const d of [S.range(m),p.a/2,p.radius*5]){
   clear();
   const pose=view(m,.75,pitch,d,d===S.range(m)?[0,0,0]:pivot);
   const hits=S.draw(c,m,{...pose,selected:p.name});
   assert(hits.every(hit=>[hit.x,hit.y,hit.r].every(Number.isFinite)));
   assert(segments.every(s=>s.every((v,i)=>v>=-3.01&&v<=(i%2?pose.h:pose.w)+3.01)));
   if(d===p.radius*5){
    const hit=hits.find(hit=>hit.p===p);
    assert(hit&&Math.abs(hit.r-140)<3&&Math.hypot(hit.x-512,hit.y-384)<1e-5)
   }
   assert.equal(saves,0);
  }
 }
}
const m=get('GJ 436'),p=m.plotted[0];
clear();
let pose=view(m,0,1.1);
const exact=S.draw(c,m,{...pose,trueSize:true,selected:p.name});
const star=exact.find(o=>o.p.star);
assert(Math.abs(star.r-m.star.radius*pose.scale/S.range(m))<1e-8);
const [x,,z]=S.position(p,0);
const a=Math.atan2(x,z);
clear();
const behind=S.draw(c,m,view(m,a,0));
assert.deepEqual(depths,[p.name,m.star.name]);
assert(!behind.some(h=>h.p===p));
assert(!labels.includes(p.name));
clear();
const ahead=S.draw(c,m,view(m,a+Math.PI,0));
assert.deepEqual(depths,[m.star.name,p.name]);
assert.equal(ahead[0].p,p);
clear();
assert.deepEqual(S.draw(c,m,{...pose,alpha:0}),[]);
assert.equal(depths.length,0);
console.log('Space orbits verified across 4,510 records, including clipped paths, close passes, stellar occlusion and physical scale.');
