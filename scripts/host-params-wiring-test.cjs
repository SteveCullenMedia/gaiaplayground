// Task 019: HostParams lazy loading, StellarClass wiring and the evidence rows. Node, no browser, no dependencies.
// Network is a counting stub over the shipped files; the DOM is a minimal fake (panel structure only).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist');
const read=n=>fs.readFileSync(path.join(dist,n),'utf8');
const requests=[],handlers={};
const fetchStub=async url=>{
 requests.push(url);
 const file=path.join(dist,url.replace(/^\//,''));
 if(!fs.existsSync(file))return {ok:false,status:404};
 return {ok:true,status:200,json:async()=>JSON.parse(fs.readFileSync(file,'utf8'))}
};
// Fake document: records listeners (pointer gating) and builds inert elements.
class El{
 constructor(tag){this.tag=tag;this.children=[];this.className='';this.textContent='';this.attrs={};this.dataset={};this.isConnected=false;this.classList={add:c=>{this.className+=' '+c}}}
 append(...k){for(const c of k)this.children.push(c)}
 replaceChildren(...k){this.children=[...k]}
 setAttribute(k,v){this.attrs[k]=v}
 walk(f){f(this);for(const c of this.children)c.walk(f)}
}
const document={addEventListener:(t,fn)=>{(handlers[t]??=[]).push(fn)},createElement:t=>new El(t)};
const src=['explorer/stellar-class.js','explorer/host-params.js'].map(read).join('\n');
const {S,H}=Function('document','fetch',src+';return {S:StellarClass,H:HostParams}')(document,fetchStub);
const wait=async(f,ms=3000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw Error('timeout');await new Promise(r=>setTimeout(r,5))}};
const hostsFile=JSON.parse(read('explorer/host-params-hosts.json')),planetsFile=JSON.parse(read('explorer/host-params-planets.json'));
(async()=>{
 // 1. First paint: classification runs, no request is made.
 for(const n of ['kap And','NN Ser','TRAPPIST-1'])S.of({name:n,temp:5000});
 assert.equal(H.peek('kap And'),null);
 assert.equal(requests.length,0,'no request before a selection');
 // Bare catalog fallback (no params): NN Ser and the two sdB hosts are never early-type stars.
 for(const [n,t,rs,ms] of [['NN Ser',57000,.02,.535],['NY Vir',33000,.14,.46],['2MASS J19383260+4603591',29564,.203,.48]]){
  const k=S.of({name:n,temp:t,rs,ms});
  assert(k.compact&&!k.earlyType,n+' compact, not early type');assert(/white-dwarf|hot-subdwarf/.test(k.kind),n);
  assert(k.lum>0&&k.lumFrom==='catalog R and Teff','fallback luminosity proxy for '+n)
 }
 const hotBig=S.of({name:'Hot giant',temp:30000,rs:6,ms:15});
 assert(hotBig.earlyType&&hotBig.basis.some(b=>/catalog proxy/.test(b)),'proxy rule still finds a real early-type star');
 assert.equal(S.of({name:'Hot unknown R',temp:30000}).earlyType,false,'Teff alone is never early type');
 // 2. First host selection loads the hosts file only, then applies at an idle frame.
 assert.equal(H.host('kap And'),null,'null until loaded');
 await H.ready('hosts');
 assert.deepEqual(requests,['/explorer/host-params-hosts.json'],'one request, hosts only');
 await wait(()=>H.applied('hosts'));
 assert.equal(requests.length,1);
 const kap=S.of({name:'kap And',temp:11327,rs:2.1,ms:2.77});
 assert.equal(kap.lumClass,'IV');assert.equal(kap.lumBasis,'spectral type');
 assert(kap.basis.includes('luminosity class IV (spectral type)'));assert(kap.vsini>100);assert(kap.ruwe>1.4);assert(kap.multiplicity);
 assert.equal(kap.sptype,'B9 IVn');assert.equal(kap.kind,'hot');assert(kap.rapid);
 const tr=S.of({name:'TRAPPIST-1',temp:2566});
 assert.equal(tr.lumClass,'V');assert(/^M8/.test(tr.sptype));assert.equal(tr.kind,'m-active');
 const nn=S.of({name:'NN Ser',temp:57000});
 assert.equal(nn.kind,'white-dwarf');assert(!nn.earlyType);
 for(const n of ['PSR B1257+12','PSR B0329+54','PSR J2322-2650']){const p=S.of({name:n});assert.equal(p.kind,'pulsar');assert(p.compact&&!p.lumClass)}
 // WD spectral type without a radius or designation.
 assert.equal(S.of({name:'WD 0806-661',temp:10393}).kind,'white-dwarf');
 assert.equal(S.of({name:'UCAC4 328-061594'}).remnant,'white-dwarf');
 // Class from log g never from Teff: a dwarf-like hint is not a luminosity class.
 let dwarfLike=0;for(const [n,h] of Object.entries(hostsFile.hosts))if(h.class==='dwarf-like'&&h.te&&dwarfLike<30){dwarfLike++;const k=S.of({name:n,temp:h.te[0]});assert.equal(k.lumClass,null,n);assert.equal(k.surfaceGravityClass,'dwarf-like',n)}
 assert(dwarfLike>0);
 // A subdwarf spectral type is class VI, not a compact object.
 const coRoT=S.of({name:'CoRoT-32',temp:5970,rs:.79});assert.equal(coRoT.lumClass,'VI');assert(!coRoT.compact);
 // A spectral class III host is a giant even if the catalog log g proxy says otherwise.
 const giantHost=Object.entries(hostsFile.hosts).find(([n,h])=>h.class==='III'&&h.te);
 assert.equal(S.of({name:giantHost[0],temp:giantHost[1].te[0]}).kind,'giant');
 // 3. Planet selection loads the planets file, once.
 assert.equal(H.planet('55 Cnc e'),null);
 await H.ready('planets');await wait(()=>H.applied('planets'));
 assert.deepEqual(requests,['/explorer/host-params-hosts.json','/explorer/host-params-planets.json']);
 H.host('kap And');H.planet('kap And b');H.host('TRAPPIST-1');assert.equal(requests.length,2,'cached');
 const lam=H.obliquity('55 Cnc e');
 assert(lam&&lam.lambda===72&&lam.up===13&&lam.down===12&&/^https:/.test(lam.ref.url),'λ exposed with its error and reference');
 assert.equal(H.obliquity('kap And b'),null,'no λ where unmeasured');
 // 4. Rows: unknowns are "Not measured"; every shown value has a badge and a reference link.
 const trRows=H.hostRows('TRAPPIST-1'),by=(rows,l)=>rows.find(r=>r.label===l);
 assert.equal(by(trRows,'Gaia DR3 source ID').missing,true,'hosts7 supplies the id; not loaded yet');
 await H.loadIds();
 assert.equal(by(H.hostRows('TRAPPIST-1'),'Gaia DR3 source ID').missing,false);
 assert(/^\d{15,19}$/.test(by(H.hostRows('TRAPPIST-1'),'Gaia DR3 source ID').text),'id is a digit string');
 const miss=H.hostRows('PSR B1257+12');assert.equal(by(miss,'Spectral type').text,'Not measured');assert.equal(by(miss,'Rotation v sin i').text,'Not measured');
 let rowsChecked=0,notMeasured=0;
 const check=(rows,who)=>{for(const r of rows){
  assert(['Observed','Derived','Model','Illustrative'].includes(r.badge),who+' '+r.label);
  if(r.missing){assert.equal(r.text,'Not measured',who+' '+r.label);assert.equal(r.ref,null);notMeasured++}
  else{assert(r.ref&&/^https?:\/\//.test(r.ref.url)&&r.ref.label,who+' '+r.label+' has a reference');assert.notEqual(r.text,'Not measured');assert(!/NaN|undefined|null/.test(r.text),who+' '+r.label+' '+r.text)}
  rowsChecked++}};
 for(const n of Object.keys(hostsFile.hosts))check(H.hostRows(n),n);
 for(const n of Object.keys(planetsFile.planets))check(H.planetRows(n),n);
 const sp=by(H.hostRows('kap And'),'Spectral type');assert.equal(sp.text,'B9 IVn');
 assert.equal(by(H.hostRows('kap And'),'Luminosity class').text,'Class IV · from spectral type');
 assert.match(by(H.hostRows('kap And'),'Rotation v sin i').text,/^142 \+13 −21 km\/s$/);
 assert.equal(by(H.hostRows('kap And'),'Gaia DR3 source ID').missing,false);
  assert.equal(by(H.hostRows('kap And',{gaiaId:'123456789012345678'}),'Gaia DR3 source ID').text,'123456789012345678','string id from hosts7 wins');
 // 5. Panel DOM: collapsed by default, every value row carries an anchor with a reference.
 const box=H.panel('kap And',{planet:'kap And b',caption:'Illustrative waves',captionRef:{label:'Stellar oscillations',url:'https://doi.org/10.1103/RevModPhys.93.015001'}});
 assert.equal(box.tag,'details');assert.equal(box.open,false);
 let values=0,anchors=0,credit='';
 box.walk(e=>{if(e.className==='hp-row'&&!/hp-missing/.test(e.className))values++;if(e.className==='hp-credit')credit=e.textContent;if(e.tag==='a'){anchors++;assert(/^https?:/.test(e.href))}});
 assert(anchors>=8,'anchors '+anchors);assert(/NASA Exoplanet Archive/.test(credit)&&/ESA\/Gaia\/DPAC/.test(credit),'credit lines in the panel footer');
 box.walk(e=>{if(e.className&&/^hp-row/.test(e.className)){const miss=/hp-missing/.test(e.className),a=[];e.walk(x=>{if(x.tag==='a')a.push(x)});assert.equal(a.length,miss?0:1,'one reference per displayed value')}});
 // 6. No visual jump mid-interaction: a pointer down defers the apply.
 H.configure({reset:true});requests.length=0;
 handlers.pointerdown[0]();
 await H.ready('hosts');await new Promise(r=>setTimeout(r,60));
 assert.equal(H.applied('hosts'),false,'deferred while a pointer is down');assert.equal(H.peek('kap And'),null);
 handlers.pointerup[0]();await wait(()=>H.applied('hosts'));assert(H.peek('kap And'));
 console.log('HostParams wiring: '+rowsChecked+' rows checked ('+notMeasured+' "Not measured"), '+Object.keys(hostsFile.hosts).length+' hosts, '+Object.keys(planetsFile.planets).length+' planets, lazy load, idle apply, early-type proxy and panel checks passed.')
})().catch(e=>{console.error(e);process.exit(1)});
