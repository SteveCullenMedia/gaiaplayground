// Research planner: your site, your night, honest ranking (task 028). Runs inside scripts/orbit-test.mjs (tools/check.sh) or alone:
//   node scripts/planner-test.cjs
// A fixed instant and two fixed sites. The transit model, altitude and odds are the production Lab and Workbench; only presentation is checked.
const fs=require('fs'),assert=require('assert/strict');
const Lab=require('../dist/explorer/research/science.js'),Site=require('../dist/explorer/research/site.js');
const catalog=JSON.parse(fs.readFileSync('dist/explorer/research/targets.json','utf8')).records.map(Lab.target);
const src=fs.readFileSync('dist/explorer/research/research.js','utf8'),html=fs.readFileSync('dist/explorer/research/index.html','utf8');
const day=86400000,NOW=Date.UTC(2026,11,21,4,0,0);// 23:00 Dec 20 in Columbus, 15:00 Dec 21 in Sydney
const base={scope:'Seestar S50',ap:50,width:.73,height:1.29,sec:20,pad:45,cut:25,noise:1.5};
const sites={
 Columbus:{...base,city:'Columbus, OH',lat:39.9612,lon:-82.9988,zone:'America/New_York'},
 Sydney:{...base,city:'Sydney',lat:-33.87,lon:151.21,zone:'Australia/Sydney'}
};

// 1. The start date is the site's own local date (the planner's "tonight").
assert.equal(Site.tonight(NOW,'America/New_York'),'2026-12-20');
assert.equal(Site.localDate(NOW,'America/New_York'),'2026-12-20');
assert.equal(Site.tonight(NOW,'Australia/Sydney'),'2026-12-21');
assert.equal(Site.localDate(NOW,'Australia/Sydney'),'2026-12-21');
// The small hours still belong to the night that began the evening before (04:00 local in Columbus on Dec 21).
assert.equal(Site.tonight(Date.UTC(2026,11,21,9),'America/New_York'),'2026-12-20');
assert.equal(Site.localDate(Date.UTC(2026,11,21,9),'America/New_York'),'2026-12-21');
// Times carry the site's UTC offset, including a half-hour zone and daylight saving.
assert.equal(Site.offset(NOW,'America/New_York'),'UTC−5');
assert.equal(Site.offset(NOW,'Australia/Sydney'),'UTC+11');
assert.equal(Site.offset(Date.UTC(2026,6,1),'America/New_York'),'UTC−4');
assert.equal(Site.offset(NOW,'Asia/Kolkata'),'UTC+5:30');
assert.equal(Site.offset(NOW,'Europe/London'),'UTC');

// 2. Typed places: built-in list or coordinates, no network.
assert.deepEqual(Site.parsePlace('sydney').zone,'Australia/Sydney');
assert.equal(Site.parsePlace('Columbus').city,'Columbus, OH');
const typed=Site.parsePlace('33.87 S 151.21 E','America/New_York');
assert.equal(typed.lat,-33.87);assert.equal(typed.lon,151.21);assert.equal(typed.zone,'Australia/Sydney');assert.match(typed.note,/Check it/);
const far=Site.parsePlace('0.5, 10','Africa/Lagos');assert.equal(far.zone,'Africa/Lagos');assert.match(far.note,/this device/);
for(const bad of ['','91, 0','10, 181','Atlantis','north pole'])assert.ok(Site.parsePlace(bad).error,bad);
assert.ok(!/fetch|XMLHttpRequest|geocod/i.test(fs.readFileSync('dist/explorer/research/site.js','utf8').replace(/\/\/.*$/gm,'')),'site.js makes no network request');

// 3. Geolocation is requested only from a tap handler: a single call site, inside locate(), reached from onclick handlers.
assert.equal(src.match(/getCurrentPosition/g).length,1);
assert.equal(src.match(/navigator\.geolocation/g).length,2);// feature test and the call, both inside locate()
const locateBody=src.slice(src.indexOf('function locate('),src.indexOf("$('locate').onclick"));
assert.ok(locateBody.includes('getCurrentPosition')&&locateBody.includes('navigator.geolocation'));
for(const id of ['locate','useGeo'])assert.match(src,new RegExp("\\$\\('"+id+"'\\)\\.onclick=\\(\\)=>locate\\("));
assert.ok(!/permissions\.query/.test(src));
for(const id of ['useGeo','useSample','placeForm','place','siteCard'])assert.ok(html.includes('id="'+id+'"'),id);

// 4. Ranking. A window that fails the limits never ranks above one that clears them. The pinned target stays listed, after them, with its reasons.
for(const [name,s] of Object.entries(sites)){
 const from=Lab.noon(Site.tonight(NOW,s.zone),s.zone),to=from+14*day;
 const all=Lab.plan(catalog.filter(p=>p.period<8),s,from,to,true).sort((a,b)=>a.mid-b.mid);
 const good=all.filter(v=>v.ok),bad=all.filter(v=>!v.ok);
 assert.ok(good.length>3&&bad.length>3,name+': fixture has both kinds ('+good.length+' / '+bad.length+')');
 for(const v of good)assert.ok(v.alt>=s.cut&&v.sun<=-12,name+' ok means clear');
 for(const v of bad)assert.ok(v.alt<s.cut||v.sun>-12,name+' not ok means a limit fails');
 // Browse order (earliest first) with the pinned target the earliest blocked window, which used to be pinned to the top.
 const pinned=bad[0];
 let rows=Site.arrange(all,pinned);
 assert.equal(rows.length,all.length);
 const firstBlocked=rows.findIndex(v=>!v.ok);
 assert.ok(rows.slice(0,firstBlocked).every(v=>v.ok)&&rows.slice(firstBlocked).every(v=>!v.ok),name+': no blocked window above a clear one');
 assert.ok(rows.includes(pinned)&&rows.indexOf(pinned)>=firstBlocked,name+': pinned stays visible, below the clear windows');
 assert.deepEqual(rows.filter(v=>v.ok).map(v=>v.mid),good.map(v=>v.mid),name+': relative order of clear windows is kept');
 // A pinned target outside the searched range is appended, not promoted.
 const outside=Lab.event(catalog.find(p=>p.name==='HD 189733 b'),Math.ceil((Lab.bjd(NOW+200*day,catalog.find(p=>p.name==='HD 189733 b'),s)-catalog.find(p=>p.name==='HD 189733 b').epoch)/catalog.find(p=>p.name==='HD 189733 b').period),s);
 rows=Site.arrange(good.slice(0,5),outside);
 assert.equal(rows.length,6);assert.equal(rows.at(-1),outside);
 // A pinned clear window keeps its normal place instead of jumping to the top.
 const middle=good[Math.floor(good.length/2)];
 rows=Site.arrange(all,middle);
 assert.equal(rows.indexOf(middle),rows.filter(v=>v.ok).indexOf(middle));assert.ok(rows.indexOf(middle)>0);
 // Reasons name the limit that failed.
 for(const v of bad){const why=Site.why(v,s.cut);assert.ok(why.length>0,name+' has a reason');assert.ok(why.every(t=>/altitude limit|daylight|too long/.test(t)))}
 // Time-of-day: a daylight window says so.
 const day1=bad.find(v=>v.sun>-12);if(day1)assert.match(Site.why(day1,s.cut).join(' '),/daylight or twilight/);
}
// Practice windows (artificial timing) are never badged and stay first.
const practice={p:{name:'X b'},n:0,practice:'Depth assumed at 1%.',alt:-90};
assert.deepEqual(Site.why(practice,25),[]);
assert.equal(Site.arrange([],practice)[0],practice);

// 5. The model is untouched: the badge and reasons read the event, they never feed back into it.
const ev=Lab.event(catalog[0],Math.ceil((Lab.bjd(NOW,catalog[0],sites.Columbus)-catalog[0].epoch)/catalog[0].period),sites.Columbus);
const before=JSON.stringify(ev);Site.why(ev,25);Site.moonNote(ev);Site.arrange([ev],ev);assert.equal(JSON.stringify(ev),before);
console.log('planner-test ok');
