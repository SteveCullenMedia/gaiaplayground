const {launch,visible}=require('./lib');
(async()=>{
 const {b,p,log}=await launch({touch:true});
 const t=Date.now();
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 for(const s of [2,6,12]){await p.waitForTimeout(s*1000-(s==2?0:[2,6][s==6?0:1]*1000));
  await p.screenshot({path:`/tmp/claude-0/s/593347501871/scratchpad/first-${s}.png`});}
 console.log('elapsed',Date.now()-t);
 console.log((await visible(p)).join('\n'));
 console.log(await p.evaluate(()=>document.body.innerText.slice(0,1200)));
 console.log(log.join('\n'));
 await b.close();
})();
