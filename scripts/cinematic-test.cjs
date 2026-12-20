// Render the production Studio disk shader into ordinary byte arrays. No
// GPU, installed fonts, DOM or external canvas implementation required.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const document={createElement(){
 const tile={};
 tile.getContext=()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(image){tile.pixels=image.data}
 });
 return tile
}};
const script=['cinema.js','orbits.js','explorer/tours.js'].map(read).join('\n');
const get=async name=>JSON.parse(read(name));
const render=vm.runInThisContext('(function(document,get,clamp){'+script+';return Tours})')(document,get,(v,a,b)=>Math.min(b,Math.max(a,v)));
let depth=0,frames=[],texts=[];
const c=new Proxy({
 save(){depth++},restore(){depth--},
 drawImage(tile,x,y,w,h){
  assert([x,y,w,h].every(Number.isFinite)&&w>0&&h>0);
  frames.push({data:tile.pixels.slice(),width:tile.width})
 },
 fillText(s){texts.push(s)}
},{get(o,k){return o[k]??((...args)=>{
 for(const val of args)if(typeof val==='number')assert(Number.isFinite(val));
 return {addColorStop(){}}
})}});
const mean=({data,width},lo=0,hi=1)=>{
 let sum=0,count=0;
 for(let i=0;i<data.length;i+=4){
  const n=i/4,r=Math.hypot((n%width+.5)*2/width-1,(Math.floor(n/width)+.5)*2/width-1);
  if(r<lo||r>hi)continue;
  count++;sum+=data[i]+data[i+1]+data[i+2]
 }
 return sum/count
};
(async()=>{
 await render.ready();
 const star={name:'Alnitak',temp:0};
 for(const t of [.5,.75,.5])render.sun(c,star,160,160,98,t);
 assert.equal(depth,0);
 assert(mean(frames[0],0,.2)>mean(frames[0],.94,1));
 assert.deepEqual(frames[0].data,frames[2].data);
 assert.notDeepEqual(frames[0].data,frames[1].data);
 const film=render.create(['GJ 436','TRAPPIST-1','55 Cnc'],false,false);
 function paint(i,t,w,h){
  frames=[];texts=[];
  render.render(c,w,h,film,(i+t)/3,true);
  assert.equal(depth,0);assert(frames.length>=2);
  return frames.find(frame=>frame.width!==384)
 }
 const full=paint(0,.32,1280,720);
 assert(texts.some(t=>t.includes('Escaping hydrogen')));
 const thin=paint(0,.8,1280,720);
 assert(mean(full)>2*mean(thin));
 film.fx.Gas=false;
 paint(0,.52,720,720);
 assert(!texts.some(t=>t.includes('Escaping hydrogen')));
 paint(1,.52,720,1280);paint(2,.75,1280,720);
 console.log('Studio passes limb darkening, rotation, repeatable scrubbing, crescent phases, UV disclosure and three film aspect ratios.')
})().catch(e=>{console.error(e);process.exitCode=1});
