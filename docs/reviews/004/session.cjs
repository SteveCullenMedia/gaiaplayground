// Review 004: sessionStorage growth from workspace.js capture() over repeated view changes.
const {chromium}=require('playwright');const base='http://127.0.0.1:8765';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1180,height:820}});
 await p.goto(base+'/explorer/');await p.waitForTimeout(5000);
 const size=()=>p.evaluate(()=>{let n=0,k=0;for(let i=0;i<sessionStorage.length;i++){const key=sessionStorage.key(i);n+=key.length+sessionStorage.getItem(key).length;if(key.startsWith('desk.visit.'))k++}return {chars:n,visitKeys:k}});
 console.log('start',JSON.stringify(await size()));
 const kinds=['sky','space','systems','earth','studio'];
 for(let i=0;i<60;i++){await p.evaluate(k=>Explorer.go(k),kinds[i%5]).catch(e=>console.log('go fail',e.message));await p.waitForTimeout(400)}
 console.log('after 60 view changes',JSON.stringify(await size()));
 const biggest=await p.evaluate(()=>{let m=0;for(let i=0;i<sessionStorage.length;i++)m=Math.max(m,sessionStorage.getItem(sessionStorage.key(i)).length);return m});
 console.log('largest entry chars',biggest);await b.close()})();
