// Review 004: does the address-bar URL after opening a system reproduce the view for someone else?
const {chromium}=require('playwright');const base='http://127.0.0.1:8765';
(async()=>{const b=await chromium.launch();
 const a=await b.newPage({viewport:{width:1180,height:820}});await a.goto(base+'/explorer/?system=WASP-12');await a.waitForTimeout(6000);
 const url=a.url(),hostA=await a.evaluate(()=>document.getElementById('sysCard')?.innerText.slice(0,60));
 await a.reload();await a.waitForTimeout(6000);const hostReload=await a.evaluate(()=>document.body.dataset.scene+' | '+document.getElementById('sysCard')?.innerText.slice(0,60));
 const ctx=await b.newContext({viewport:{width:1180,height:820}}),c=await ctx.newPage();await c.goto(url);await c.waitForTimeout(6000);
 const hostB=await c.evaluate(()=>document.body.dataset.scene+' | '+document.getElementById('sysCard')?.innerText.slice(0,60));
 console.log(JSON.stringify({addressBar:url,original:hostA,afterReloadSameBrowser:hostReload,freshBrowserSameURL:hostB}));await b.close()})();
