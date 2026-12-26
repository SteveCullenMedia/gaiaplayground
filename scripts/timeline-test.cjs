// Discovery timeline (task 065): packed data integrity and the pure functions of dist/explorer/timeline.js.
//   node scripts/timeline-test.cjs
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),raw=JSON.parse(fs.readFileSync(path.join(root,'dist/explorer/discoveries.json'),'utf8'));
const context={console,sessionStorage:{getItem:()=>null,setItem(){}},URLSearchParams,addEventListener(){}};
context.window=context;vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root,'dist/explorer/timeline.js'),'utf8')+';this.T=Timeline',context);
const T=context.T,d=T.prepare(raw);

assert(raw.planets.length>6000&&raw.doi==='10.26133/NEA13'&&/^\d{4}-\d\d-\d\d$/.test(raw.accessed));
const all=d.hosts.flatMap(h=>h.planets);
assert.strictEqual(all.length+d.undated,raw.planets.length,'every planet is listed or counted as undated');
assert.strictEqual(new Set(all.map(p=>p.name)).size,all.length,'planet names are unique');
// Every archive method belongs to a named group or "Other".
for(const m of raw.methods)assert(T.GROUPS.some(g=>g[3].includes(m)),'ungrouped method '+m);
const planet=(host,name)=>d.byName.get(host).planets.find(p=>p.name===name);
assert.strictEqual(planet('51 Peg','51 Peg b').year,1995);
assert.strictEqual(planet('PSR B1257+12','PSR B1257+12 c').year,1992);
assert.strictEqual(planet('PSR B1257+12','PSR B1257+12 c').method,'Pulsar Timing');
for(const h of d.hosts)if(h.l!=null)assert(h.l>=-180&&h.l<180&&Math.abs(h.b)<=90,h.name);
// Milestones are in order and cited by DOI.
T.MILESTONES.forEach((m,i)=>{assert(/^https:\/\/doi\.org\/10\./.test(m[3]));assert(!i||m[0]>T.MILESTONES[i-1][0])});

// The film's year runs monotonically from 1992 to the saved last year, and holds there.
const disc={to:2026};
assert.strictEqual(T.filmYear(disc,0).year,1992);
assert.strictEqual(T.filmYear(disc,.72).year,2026);
assert.strictEqual(T.filmYear(disc,1).year,2026);
let before=0;for(let i=0;i<=900;i++){const y=T.filmYear(disc,i/900).year;assert(y>=before&&y<=2026);before=y}
assert(T.valid(disc)&&!T.valid({to:'2026'})&&!T.valid({to:2026,method:'nonsense'})&&!T.valid(null));
console.log('TIMELINE_OK',raw.planets.length,'planets to',d.last);
