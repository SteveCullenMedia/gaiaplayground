// One URL module reads and writes Explorer state. Runs the production source of ExplorerURL
// (navigation.js, between its begin and end markers) against the real host catalog.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nav=fs.readFileSync('dist/explorer/navigation.js','utf8');
const a=nav.indexOf('// ExplorerURL begin'),b=nav.indexOf('// ExplorerURL end');
assert.ok(a>=0&&b>a,'ExplorerURL markers missing in navigation.js');
const hostNameSource=fs.readFileSync('dist/app.js','utf8').match(/const hostName=[^\n]*/)[0];
const hosts=JSON.parse(fs.readFileSync('dist/hosts7.json','utf8'));

function load(url){
 const u=new URL(url,'https://x.test'),calls=[];
 const location={search:u.search,hash:u.hash,pathname:u.pathname};
 const history={state:{gx:0},replaceState(s,t,to){calls.push(to);const n=new URL(to,'https://x.test');location.search=n.search;location.hash=n.hash}};
 const ctx={location,history,note:()=>{},console,URLSearchParams};ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(hostNameSource+';'+nav.slice(a,b),ctx);
 return {U:ctx.ExplorerURL,location,calls,ctx}
}
const {U}=load('/explorer/');
const route=(search,hash='')=>{const r=U.read(search,hash);delete r.params;return JSON.parse(JSON.stringify(r))};
let n=0;
const t=(name,fn)=>{fn();n++};

// Name resolution through the names already in the catalog.
const name=input=>{const h=U.resolve(hosts,input);return h&&(h.planet||h.host.name)};
t('aliases of one star',()=>{
 for(const s of ['kap And','KAP AND','kap and','kappa-and','Kappa And','kappa_and','  kap And  ','kap%20And'.replace('%20',' ')])assert.equal(name(s),'kap And',s);
});
t('case, hyphen and spacing',()=>{
 assert.equal(name('trappist-1'),'TRAPPIST-1');
 assert.equal(name('TRAPPIST 1'),'TRAPPIST-1');
 assert.equal(name('trappist-1 E'),'TRAPPIST-1 e');
 assert.equal(name('wasp-12 b'),'WASP-12 b');
 assert.equal(name('Epsilon Eridani'),'eps Eri');
 assert.equal(name('PROXIMA CENTAURI'),'Proxima Cen');
});
t('exact spelling beats a case-insensitive match',()=>{
 assert.equal(name('55 Cnc b'),'55 Cnc b');
 assert.equal(U.resolve(hosts,'55 Cnc B').host.name,'55 Cnc B');
});
t('unknown names stay unknown',()=>{
 for(const s of ['NoSuchStar b','HD 15082','kap Andromedae','','   ',null,undefined,'__proto__'])assert.equal(U.resolve(hosts,s),null,String(s));
});

// Link forms: old, new, mixed case, unknown, conflicting.
const cases=[
 ['?system=WASP-12',{kind:'system',name:'WASP-12',view:0}],
 ['?system=wasp-12%20b',{kind:'system',name:'wasp-12 b'}],
 ['?system=kap+And',{kind:'system',name:'kap And'}],
 ['?system=NoSuchStar%20b',{kind:'system',name:'NoSuchStar b'}],
 ['?system=HD+189733+b&transit=1&tess=1',{kind:'system',view:3,tess:true}],
 ['?system=WASP-12&close=1',{kind:'system',close:true}],
 ['?scene=systems&system=WASP-12&body=WASP-12+b&view=3&cycle=2&tess=1',{kind:'system',body:'WASP-12 b',view:3,cycle:2,tess:true}],
 ['?scene=systems&system=WASP-12&view=9',{kind:'system',view:0}],
 ['?system=TRAPPIST-1&film=HD%20189733%20b',{kind:'studio'}],
 ['?film=WASP-12+b&cycle=1',{kind:'studio'}],
 ['?system=TRAPPIST-1&constellation=Orion',{kind:'system'}],
 ['?system=TRAPPIST-1&earth=1',{kind:'system'}],
 ['?system=TRAPPIST-1&star=Vega',{kind:'system'}],
 ['?space=trappist-1+e&pass=1&view=transit',{kind:'space',name:'trappist-1 e',pass:true,view:'transit'}],
 ['?space=x&view=bogus',{kind:'space',view:null}],
 ['?scene=space&target=host:TRAPPIST-1',{kind:'target',ref:{catalog:'host',key:'TRAPPIST-1'}}],
 ['?scene=space&target=hyg:42',{kind:'target',ref:{catalog:'hyg',key:42}}],
 ['?target=hyg:99999999',{kind:'none'}],
 ['?target=gaia:5',{kind:'none'}],
 ['?constellation=Orion',{kind:'constellation',name:'Orion'}],
 ['?star=Vega&constellation=Orion',{kind:'constellation'}],
 ['?star=Vega',{kind:'star',name:'Vega'}],
 ['?earth=gaia',{kind:'earth',gaia:true}],
 ['?earth=1',{kind:'earth',gaia:false}],
 ['?journey=TRAPPIST-1',{kind:'locate',name:'TRAPPIST-1'}],
 ['?director=vertical',{kind:'director',vertical:true}],
 ['?flyby=55+Cnc+e&system=WASP-12',{kind:'flyby',name:'55 Cnc e'}],
 ['?tour=extreme',{kind:'tour',tour:'extreme'}],
 ['?tour=worlds',{kind:'tour',tour:'worlds'}],
 ['?scene=research',{kind:'scene',scene:'research'}],
 ['?scene=systems',{kind:'scene',scene:'systems'}],
 ['?research=?target=WASP-12+b',{kind:'research'}],
 ['?utm_source=x',{kind:'none'}],
 ['',{kind:'none'}],
 ['?discover=1&hosts=100&min=3&only=1',{kind:'none',discover:{hosts:100,min:3,only:true}}],
];
for(const [search,want] of cases)t(search,()=>{
 const got=route(search);
 for(const [k,v] of Object.entries(want))assert.deepEqual(got[k],v,search+' → '+k+' = '+JSON.stringify(got[k]));
});
t('a shared journey hash wins over every query',()=>{
 assert.equal(route('?system=WASP-12&film=x','#journey=abc').kind,'journey');
 assert.equal(route('?system=WASP-12','#other').kind,'system');
});

// Round trip: a snapshot written as a link reopens the same target, view and camera.
const systems=(host,body,x={})=>({kind:'systems',host,body,view:0,cycle:null,visit:-1,...x});
const roundtrip=[
 [systems('WASP-12','WASP-12 b',{view:3,cycle:2,visit:0}),'?scene=systems&system=WASP-12&body=WASP-12+b&view=3&cycle=2&tess=1'],
 [systems('kap And','kap And'),'?scene=systems&system=kap+And&star=1'],
 [systems('TRAPPIST-1','TRAPPIST-1 e',{view:1}),'?scene=systems&system=TRAPPIST-1&body=TRAPPIST-1+e&view=1'],
 [systems('HD 189733','HD 189733 b',{view:3,cycle:null,visit:-1}),'?scene=systems&system=HD+189733&body=HD+189733+b&view=3'],
 [{kind:'space',target:{catalog:'host',key:'55 Cnc'}},'?scene=space&target=host%3A55+Cnc'],
 [{kind:'space',target:{catalog:'hyg',key:42}},'?scene=space&target=hyg%3A42'],
 [{kind:'space',pivot:'TRAPPIST-1',localSystem:{focused:true,planet:'TRAPPIST-1 e'}},'?scene=space&space=TRAPPIST-1+e'],
 [{kind:'space',pivot:'TRAPPIST-1',localSystem:{focused:false,planet:'TRAPPIST-1 e'}},'?scene=space&space=TRAPPIST-1'],
 [{kind:'space',target:{catalog:'gaia',key:7,point:{id:'1'}}},'?scene=space'],
 [{kind:'space',pivot:'55 Cnc',index:null},'?scene=space&target=host%3A55+Cnc'],
 [{kind:'space',pivot:'sun'},'?scene=space'],
 [{kind:'space',pivot:'free',pivotHyg:12},'?scene=space&target=hyg%3A12'],
 [{kind:'discover',hostMode:true,hostRadius:100,hostMin:3,hostSolo:true},'?scene=discover&discover=1&hosts=100&min=3&only=1'],
 [{kind:'discover',hostMode:false},'?scene=discover'],
 [{kind:'studio',project:{}},'?scene=studio'],
 [{kind:'research'},'?scene=research'],
 [{kind:'earth'},'?scene=earth'],
];
for(const [snap,want] of roundtrip)t('round trip '+want,()=>{
 const url=U.href(snap);
 assert.equal(url,want);
 assert.equal(U.href(snap,'?gl=1'),want+'&gl=1');
 const r=U.read(url);
 if(snap.kind==='systems'){
  assert.equal(r.kind,'system');assert.equal(r.star,snap.body===snap.host);
  const hit=U.resolve(hosts,r.name),planet=hit.planet||hit.host.planets.find(p=>U.norm(p)===U.norm(r.body));
  assert.equal(hit.host.name,snap.host);
  assert.equal(planet||hit.host.name,snap.body);
  assert.equal(r.view,snap.view);
  assert.equal(r.cycle,snap.view===3?snap.cycle:null);
  assert.equal(r.tess,snap.view===3&&snap.visit>=0);
  const l=U.link(r,planet||hit.host.name);
  assert.equal(l.get('system'),snap.body);
  assert.equal(l.get('transit')==='1',snap.view===3);
 }else if(snap.kind==='space'&&/target=/.test(url)){
  assert.equal(r.kind,'target');
  const [catalog,key]=new URL('https://x/'+want).searchParams.get('target').split(':');
  assert.deepEqual(JSON.parse(JSON.stringify(r.ref)),{catalog,key:catalog==='hyg'?Number(key):key});
 }else if(snap.kind==='space'&&/space=/.test(url))assert.equal(r.kind,'space');
 else if(snap.kind==='discover'){assert.equal(r.kind,'scene');assert.equal(!!r.discover,snap.hostMode)}
 else assert.equal(r.kind,'scene');
 assert.equal(U.href(snap),U.href(snap,url),'writing twice is stable');
});
t('an old link is rewritten in place and a pristine page is left alone',()=>{
 let w=load('/explorer/?system=kap+And');
 const {U:V,location,calls}=w;
 V.sync({kind:'systems',host:'kap And',body:'kap And',view:0,visit:-1});
 assert.deepEqual(calls,['/explorer/?scene=systems&system=kap+And&star=1']);
 V.sync({kind:'systems',host:'kap And',body:'kap And',view:0,visit:-1});
 assert.equal(calls.length,1,'no second write for the same view');
 assert.equal(V.launch.kind,'system','the shared link is still what the page opened');
 w=load('/explorer/');w.U.sync({kind:'sky'});assert.equal(w.calls.length,0);
 w=load('/explorer/?system=WASP-12');
 const done=w.U.hold(new Promise(r=>setTimeout(r,5)));
 w.U.sync({kind:'sky'});assert.equal(w.calls.length,0,'held while the link is still opening');
 return done
});
t('hash and unrelated parameters survive a rewrite',()=>{
 const w=load('/explorer/?gl=1&system=WASP-12#x');
 w.U.sync({kind:'systems',host:'WASP-12',body:'WASP-12 b',view:0,visit:-1});
 assert.deepEqual(w.calls,['/explorer/?scene=systems&system=WASP-12&body=WASP-12+b&gl=1#x']);
});
console.log('OK · '+n+' link checks: resolver, precedence, canonical form, round trip, in-place rewrite.');
