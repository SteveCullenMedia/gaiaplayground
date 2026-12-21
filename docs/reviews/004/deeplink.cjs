// Review 004: what does a user see for an invalid deep link? Captures #notice text over 6 s.
const {chromium}=require('playwright');const base='http://127.0.0.1:8765';
const routes=['/explorer/?system=NoSuchStar%20b','/explorer/?star=abc','/explorer/?view=nope','/explorer/?film=garbage&cycle=-5','/explorer/#journey=%%%','/explorer/?space=1','/explorer/?constellation=Nope'];
(async()=>{const b=await chromium.launch();
for(const r of routes){const p=await b.newPage({viewport:{width:1180,height:820}});const seen=new Set();
 await p.goto(base+r,{waitUntil:'load'});
 for(let i=0;i<24;i++){const t=await p.evaluate(()=>{const n=document.getElementById('notice');const s=document.getElementById('xStatus');return [n&&!n.hidden?n.textContent:'',s?.textContent||'']}).catch(()=>['','']);t.filter(Boolean).forEach(x=>seen.add(x));await p.waitForTimeout(250)}
 const film=await p.evaluate(()=>document.getElementById('csTitle')?.value||document.querySelector('[id^=cs][id$=Title]')?.value||'').catch(()=>'');
 console.log(JSON.stringify({route:r,scene:await p.evaluate(()=>document.body.dataset.scene),notices:[...seen],film}));await p.close()}
await b.close()})();
