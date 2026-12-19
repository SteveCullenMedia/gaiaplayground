// Rebuild cumulative color-magnitude histograms and representative targets
// for every selectable tier. Optional first argument is a cache of decoded VBOs.
import {readFileSync,writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const src=f=>new URL('../dist/'+f,import.meta.url)
const read=f=>readFileSync(src(f),'utf8')
const tiers=JSON.parse(read('app.js').match(/^const tiers=(\[.*\]);$/m)[1])
let decoded
const self={postMessage:r=>decoded=r}
runInNewContext(read('decode.js'),{self,Blob,Response,DecompressionStream})
const match=runInNewContext(read('population.js')+';Population')
const hist=new Uint32Array(80*80),counts=new Array(8).fill(0),examples=counts.map(()=>[]),out=[]
let start=0
for(const t of tiers){
 for(const {path,n} of t.parts){
  let raw
  if(process.argv[2]){
   const f=readFileSync(process.argv[2]+'/data-'+start+'.vbo')
   raw=f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength)
  }else{
   const a=readFileSync(src(path));await self.onmessage({data:[a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength),n,start]})
   raw=decoded.slice(16+32*new Uint32Array(decoded)[2],16+32*new Uint32Array(decoded)[2]+28*n)
  }
  if(raw.byteLength!==n*28)throw Error('Page mismatch')
  const v=new Float32Array(raw),s=new Int16Array(raw)
  for(let i=0;i<n;i++){
   const k=i*7,j=k*2,x=v[k],y=v[k+1],z=v[k+2],q=.01*s[j+13]
   const u=s[j+6]*q,b=s[j+7]*q,w=s[j+8]*q
   const d=x*x+y*y+z*z,V=u*u+b*b+w*w,C=s[j+11],M=.001*s[j+10]+5-2.5*Math.log10(d)
   const a=Math.floor((C+500)/60),m=Math.floor((M+6)/.3)
   if(a>=0&&m>=0&&a<80&&m<80)hist[m*80+a]++
   const time=-(x*u+y*b+z*w)/(V||1)
   const near=(x+u*time)**2+(y+b*time)**2+(z+w*time)**2
   for(let layer=0;layer<8;layer++){
    if(layer&&!match.accept(layer,C,M,d,V,time,near))continue
    counts[layer]++
    const rank=layer===5?-V:layer===6?near:d,list=examples[layer]
    if(list.length<6||rank<list[5][0]){
     list.push([rank,start+i]);list.sort((a,b)=>a[0]-b[0]);list.length=Math.min(6,list.length)
    }
   }
  }
  start+=n
 }
 if(start!==t.n)throw Error('Sample mismatch')
 out.push({n:start,hist:Array.from(hist),counts:[...counts],targets:examples.map(xs=>xs.map(x=>x[1]))})
}
console.log(counts)
writeFileSync(src('discovery.json'),JSON.stringify(out))
