const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(5000);
 const step=async(name,fn,wait=4000)=>{const t=Date.now();try{await fn()}catch(e){console.log('ERR',name,e.message.slice(0,150))}await p.waitForTimeout(wait);await p.screenshot({path:S+name+'.png'});console.log('##',name,p.url().replace('http://127.0.0.1:8765',''),Date.now()-t,'ms');};
 await step('s1-flystar',()=>p.tap('#goStar'),8000);
 console.log((await visible(p)).join('\n'));
 console.log(await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,900)));
 console.log(log.join('\n'));
 await b.close();
})();
