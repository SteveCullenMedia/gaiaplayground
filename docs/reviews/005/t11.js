const {launch,visible}=require('./lib');
const S='/tmp/claude-0/s/593347501871/scratchpad/';
(async()=>{
 // portrait
 let {b,p,log}=await launch({touch:true,w:1024,h:1366});
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(6000);
 await p.screenshot({path:S+'o1-portrait-first.png'});
 console.log('portrait overflow', await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
 await p.tap('#xSearch');await p.waitForTimeout(800);await p.fill('#xTerm','HD 189733');await p.waitForTimeout(1200);
 await p.tap('#drawer button:has-text("System")');await p.waitForTimeout(6000);
 await p.screenshot({path:S+'o2-portrait-systems.png'});
 console.log('portrait systems overflow', await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
 console.log((await visible(p)).filter(x=>/sysQuery|researchObject|sysEye|closeOrbit|sysDetails|practiceLink/.test(x)).join('\n'));
 await p.tap('#researchObject');await p.waitForTimeout(7000);
 await p.screenshot({path:S+'o3-portrait-research.png'});
 await b.close();
 // reduced motion + a11y static scan on default load at Mac size
 ({b,p,log}=await launch({w:1440,h:900,reduced:true}));
 await p.goto('http://127.0.0.1:8765/explorer/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(6000);
 await p.screenshot({path:S+'m1-mac-reduced.png'});
 const a11y=await p.evaluate(()=>{
  const out={noName:[],small:[],lang:document.documentElement.lang,canvases:[...document.querySelectorAll('canvas')].map(c=>c.id+':'+(c.getAttribute('aria-label')||c.getAttribute('role')||'NONE')),
   playing:!!document.querySelector('#play[aria-pressed=true]'),title:document.title};
  for(const el of document.querySelectorAll('button,a[href],input,select')){
   const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
   if(r.width<2||cs.visibility==='hidden'||el.closest('[hidden]')||cs.display==='none')continue;
   const name=(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||el.labels?.[0]?.innerText||'').trim();
   if(!name)out.noName.push(el.id||el.tagName);
   if(r.height<44||r.width<44)out.small.push((el.id||el.innerText.slice(0,16))+':'+Math.round(r.width)+'x'+Math.round(r.height));
  }
  return out});
 console.log(JSON.stringify(a11y));
 // focus order: tab 12 times
 const order=[];for(let i=0;i<14;i++){await p.keyboard.press('Tab');order.push(await p.evaluate(()=>{const e=document.activeElement;return (e.id||e.tagName)+':'+(e.getAttribute('aria-label')||e.title||e.innerText||'').trim().slice(0,18)}))}
 console.log('tab order',order.join(' > '));
 console.log('reduced-motion respected in css?',await p.evaluate(()=>{let n=0;for(const s of document.styleSheets){try{for(const r of s.cssRules)if(r.media&&/prefers-reduced-motion/.test(r.media.mediaText))n++}catch{}}return n}));
 console.log('fonts min px',await p.evaluate(()=>{const m={};for(const e of document.querySelectorAll('#chrome *,#deck *')){if(!e.childNodes.length||![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))continue;const cs=getComputedStyle(e);if(cs.display==='none')continue;const f=parseFloat(cs.fontSize);m[f]=(m[f]||0)+1}return JSON.stringify(m)}));
 await b.close();
})();
