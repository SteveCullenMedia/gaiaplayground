const {launch}=require('./lib');
(async()=>{
 const {b,p,ctx}=await launch({touch:true});
 await p.goto('http://127.0.0.1:8765/explorer/?scene=space',{waitUntil:'domcontentloaded'});await p.waitForTimeout(7000);
 const cdp=await ctx.newCDPSession(p);
 const snap=()=>p.evaluate(()=>{const s=Explorer.snapshot(false);return JSON.stringify({k:s.kind,yaw:s.yaw??s.rotation,pitch:s.pitch,d:s.distance??s.zoom??s.radius,keys:Object.keys(s).slice(0,12)})});
 console.log('before',await snap());
 const tp=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,i)=>({x:q[0],y:q[1],id:i}))});
 await tp('touchStart',[[600,500]]);for(let i=1;i<=10;i++){await tp('touchMove',[[600+i*20,500+i*6]]);await p.waitForTimeout(30)}await tp('touchEnd',[]);
 await p.waitForTimeout(800);console.log('after drag',await snap());
 await tp('touchStart',[[600,500],[700,500]]);for(let i=1;i<=10;i++){await tp('touchMove',[[600-i*15,500],[700+i*15,500]]);await p.waitForTimeout(30)}await tp('touchEnd',[]);
 await p.waitForTimeout(800);console.log('after pinch-out',await snap());
 console.log('collapse',await p.evaluate(()=>{const e=document.getElementById('collapse');return [e.getAttribute('aria-label'),e.title,e.innerText,e.textContent.trim().slice(0,30)]}));
 await b.close();
})();
