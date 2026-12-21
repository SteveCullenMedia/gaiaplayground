// Review 001 (read-only): orbital sense in Systems and planet vs. stellar surface
// direction in the Space "Transit from Earth" view. Run: node docs/reviews/001/transit-sense.cjs
const fs=require('fs'),path=require('path');
const read=n=>fs.readFileSync(path.join(__dirname,'../../../dist',n),'utf8');
const document={createElement(){const t={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>{t.pixels=i.data}})};return t}};
let src=['sightlines.js','geometry.js','photometry.js','orbits.js','sight.js','explorer/stellar-class.js','explorer/tours.js','explorer/space-ephemeris.js'].map(read).join('\n');
src=src.replace('return {starFrame,hotSurface,','return {starFrame,surface,hotSurface,');
const T=Function('document','get','clamp',src+';Tours.E=SpaceEphemeris;Tours.O=Orbits;return Tours')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
(async()=>{await T.ready();
for(const name of ['kap And','KELT-9','TRAPPIST-1','HD 189733']){
 const m=T.system(name),m0=m,p=m.plotted[0];
 const a=T.O.position(p,1),b=T.O.position(p,1+(p.period||1)*.01);
 console.log(name,'Systems/tours Orbits.position L_z sign',Math.sign(a[0]*b[1]-a[1]*b[0]));
 const mid=T.E.mid?T.E.mid(p,1000):null;
 if(mid!=null){const s0=T.E.sky(p,mid),s1=T.E.sky(p,mid+.001);console.log('  transit view: planet front',s0&&s0.front,'sky dx',s1&&(s1.x-s0.x).toExponential(2),'=> screen',s1&&(s1.x>s0.x?'moves right':'moves left'),'; star near-side surface moves',(()=>{const m=T.starFrame(null,T.surface(m0.star,true).photosphere.tilt);return -m[0]>0?'right':'left'})(),'(transit() passes no view: default frame; longitude decreases with time)')}
}})();
