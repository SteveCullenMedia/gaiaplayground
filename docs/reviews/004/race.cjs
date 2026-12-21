// Review 004: case sensitivity and competing URL routers. Records scene timeline for 8 s.
const {chromium}=require('playwright');const base='http://127.0.0.1:8765';
const routes=process.argv.slice(2);
(async()=>{const b=await chromium.launch();
for(const r of routes){const p=await b.newPage({viewport:{width:1180,height:820}});const tl=[];
 await p.goto(base+r,{waitUntil:'load'});
 for(let i=0;i<32;i++){const s=await p.evaluate(()=>document.body.dataset.scene+' '+location.search).catch(()=>'?');if(tl.at(-1)!==s)tl.push(s);await p.waitForTimeout(250)}
 console.log(r,'=>',tl.join(' -> '));await p.close()}
await b.close()})();
