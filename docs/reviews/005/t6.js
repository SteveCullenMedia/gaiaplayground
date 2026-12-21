const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(4000);
 const step=async(name,fn,wait=4000)=>{const t=Date.now();try{await fn()}catch(e){console.log('ERR',name,e.message.slice(0,200))}await p.waitForTimeout(wait);await p.screenshot({path:S+name+'.png'});console.log('##',name,Date.now()-t,'ms',p.url().replace('http://127.0.0.1:8765',''))};
 await p.tap('#xSearch');await p.waitForTimeout(1000);await p.fill('#xTerm','HD 189733');await p.waitForTimeout(1500);
 await p.tap('#drawer button:has-text("System")');await p.waitForTimeout(5000);
 await step('f1-close',()=>p.tap('#closeOrbit'),7000);
 console.log((await visible(p)).filter(x=>!/exploreTab|researchLink|studioTab|dest-/.test(x)).join('\n'));
 await step('f2-eye',()=>p.tap('#sysEye'),7000);
 console.log((await visible(p)).filter(x=>!/exploreTab|researchLink|studioTab|dest-/.test(x)).join('\n'));
 console.log(await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,900)));
 console.log(log.filter(l=>!/GPU stall/.test(l)).join('\n'));
 await b.close();
})();
