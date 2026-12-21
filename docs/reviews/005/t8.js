const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/?scene=studio',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(6000);
 const step=async(name,fn,wait=3000)=>{const t=Date.now();try{await fn()}catch(e){console.log('ERR',name,e.message.slice(0,200))}await p.waitForTimeout(wait);await p.screenshot({path:S+name+'.png'});console.log('##',name,Date.now()-t,'ms',p.url().replace('http://127.0.0.1:8765',''))};
 await step('s0',()=>{},500);
 console.log(await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,600)));
 await step('s1-save',()=>p.tap('button:has-text("Save project")'),2500);
 console.log('dialogs',await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id+': '+d.innerText.replace(/\n+/g,' | ').slice(0,400))));
 console.log('status',await p.evaluate(()=>[document.getElementById('changing'),document.getElementById('xStatus')].map(e=>e&&e.innerText)));
 await step('s2-export',()=>p.tap('button:has-text("Export")'),2500);
 console.log('dialogs',await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.pop:not([hidden])')].map(d=>d.id+': '+d.innerText.replace(/\n+/g,' | ').slice(0,500))));
 console.log((await visible(p)).filter(x=>!/exploreTab|researchLink|studioTab/.test(x)).slice(0,40).join('\n'));
 console.log(log.filter(l=>!/GPU stall/.test(l)).join('\n'));
 await b.close();
})();
