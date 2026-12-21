const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(4000);
 const snap=async()=>console.log('   STATE',await p.evaluate(()=>{try{const s=Explorer.snapshot(false);return JSON.stringify(s).slice(0,380)}catch(e){return 'nosnap '+e.message}}));
 const step=async(name,fn,wait=4000)=>{const t=Date.now();try{await fn()}catch(e){console.log('ERR',name,e.message.slice(0,200))}await p.waitForTimeout(wait);await p.screenshot({path:S+name+'.png'});console.log('##',name,p.url().replace('http://127.0.0.1:8765',''),Date.now()-t,'ms','| title:',await p.evaluate(()=>(document.getElementById('where')||{}).innerText));await snap()};
 await p.tap('#xSearch');await p.waitForTimeout(1000);await p.fill('#xTerm','HD 189733');await p.waitForTimeout(1500);
 await p.tap('#drawer button:has-text("System")');await p.waitForTimeout(6000);
 await step('c2-system',()=>{},1000);
 console.log((await visible(p)).filter(x=>!/exploreTab|researchLink|studioTab|dest-/.test(x)).join('\n'));
 console.log(await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,1500)));
 console.log(log.filter(l=>!/GPU stall/.test(l)).join('\n'));
 await b.close();
})();
