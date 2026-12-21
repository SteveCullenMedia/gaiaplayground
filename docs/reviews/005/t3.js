const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(4000);
 const step=async(name,fn,wait=3000)=>{const t=Date.now();try{await fn()}catch(e){console.log('ERR',name,e.message.slice(0,200))}await p.waitForTimeout(wait);await p.screenshot({path:S+name+'.png'});console.log('##',name,p.url().replace('http://127.0.0.1:8765',''),Date.now()-t,'ms')};
 await step('c1-search-open',()=>p.tap('#xSearch'),1500);
 console.log('drawer open',await p.evaluate(()=>document.getElementById('drawer').open), await p.evaluate(()=>document.getElementById('drawer').innerText.replace(/\n+/g,' | ').slice(0,500)));
 await step('c1-type',async()=>{await p.fill('#xTerm','HD 189733')},2500);
 console.log(await p.evaluate(()=>[...document.querySelectorAll('#drawer button')].filter(b=>b.offsetParent).map(b=>b.innerText.replace(/\n/g,' / ').slice(0,80)).join('\n')));
 await b.close();
})();
