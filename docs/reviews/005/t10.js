const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 const {b,p,log}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(4000);
 await p.tap('#xSearch');await p.waitForTimeout(800);await p.fill('#xTerm','HD 189733');await p.waitForTimeout(1200);
 await p.tap('#drawer button:has-text("System")');await p.waitForTimeout(5000);
 await p.tap('#studioTab');await p.waitForTimeout(6000);
 const t0=await p.evaluate(()=>document.querySelector('#studio .title, #csTitle,#csName')?.innerText||document.body.innerText.match(/HD 189733 b/g)?.length);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForTimeout(8000);
 console.log('after studio reload url',p.url().replace('http://127.0.0.1:8765',''),'title text:',await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,200)));
 await p.screenshot({path:S+'k1-studio-reload.png'});
 // back button after reload
 await p.goBack();await p.waitForTimeout(5000);
 console.log('after back',p.url().replace('http://127.0.0.1:8765',''),await p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | ').slice(0,160)));
 await p.screenshot({path:S+'k2-back.png'});
 await b.close();
})();
