// Review 004 throwaway: load Explorer routes in headless Chromium and record page errors,
// console errors, unhandled rejections and failed requests. Usage: node docs/reviews/004/smoke.cjs
const {chromium}=require('playwright');
const base='http://127.0.0.1:8765';
const routes=process.argv.slice(2).length?process.argv.slice(2):[
 '/explorer/','/explorer/?system=TRAPPIST-1','/explorer/?system=NoSuchStar%20b','/explorer/?system=',
 '/explorer/?star=abc','/explorer/?star=99999999999999999999','/explorer/?view=nope','/explorer/?tour=nope',
 '/explorer/?film=HD%20189733%20b','/explorer/?film=garbage&cycle=-5','/explorer/?studio=1','/explorer/?space=1',
 '/explorer/?director=1','/explorer/?constellation=Orion','/explorer/?constellation=%3Cimg%3E',
 '/explorer/#journey=AAAA','/explorer/#journey=%%%','/explorer/research/','/explorer/research/?archive=1',
 '/explorer/?system=TRAPPIST-1&transit=1&cycle=1e309','/explorer/?earth=1','/'];
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 for(const r of routes){
  const ctx=await b.newContext({viewport:{width:1180,height:820}}),p=await ctx.newPage(),log=[];
  p.on('pageerror',e=>log.push('PAGEERROR '+e.message.split('\n')[0]));
  p.on('console',m=>{if(m.type()==='error'||/unhandled/i.test(m.text()))log.push('CONSOLE '+m.text().slice(0,160))});
  p.on('requestfailed',q=>log.push('REQFAIL '+q.url().replace(base,'')+' '+q.failure()?.errorText));
  p.on('response',q=>{if(q.status()>=400)log.push('HTTP '+q.status()+' '+q.url().replace(base,''))});
  await p.addInitScript(()=>window.addEventListener('unhandledrejection',e=>console.error('UNHANDLED '+(e.reason?.stack||e.reason))));
  const t0=Date.now();
  try{await p.goto(base+r,{waitUntil:'load',timeout:60000});await p.waitForTimeout(6000)}catch(e){log.push('NAV '+e.message.split('\n')[0])}
  const st=await p.evaluate(()=>({scene:document.body.dataset.scene,title:document.title,url:location.pathname+location.search+location.hash.slice(0,30)})).catch(()=>({}));
  console.log(JSON.stringify({route:r,ms:Date.now()-t0,...st,log:[...new Set(log)].slice(0,8)}));
  await ctx.close();
 }
 await b.close();
})();
