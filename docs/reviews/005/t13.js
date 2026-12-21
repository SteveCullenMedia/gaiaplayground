const {launch}=require('./lib');
(async()=>{
 const {b,p}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/?scene=systems',{waitUntil:'domcontentloaded'});await p.waitForTimeout(7000);
 console.log(await p.evaluate(()=>{const row=document.querySelector('.ob-fact');if(!row)return 'norow';const b=row.querySelector('b');const rr=b.getBoundingClientRect();const hit=[...document.elementsFromPoint(rr.right-8,rr.top+rr.height/2)].slice(0,3).map(e=>e.tagName+'#'+e.id+'.'+e.className);return JSON.stringify({text:row.innerText,bWidth:rr.width,hit,sysCard:getComputedStyle(row).position})}));
 await b.close();
})();
