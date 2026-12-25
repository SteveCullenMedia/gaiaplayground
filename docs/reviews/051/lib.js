const {chromium}=require('playwright');
const BASE=process.env.BASE||'https://gaia-playground.thecullenstudios.com';
const VP={land:{width:1366,height:1024,t:true},port:{width:1024,height:1366,t:true},mac:{width:1512,height:982},phone:{width:390,height:844,t:true,m:true}};
let browser;
async function open(vp='mac',path='/explorer/',o={}){
 const v=VP[vp];
 if(!browser){const a={args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(!BASE.includes('127.0.0.1'))a.proxy={server:process.env.HTTPS_PROXY};browser=await chromium.launch(a);}
 const ctx=o.ctx||await browser.newContext({viewport:{width:v.width,height:v.height},hasTouch:!!v.t,isMobile:!!v.m,deviceScaleFactor:1,reducedMotion:o.reduced?'reduce':'no-preference',acceptDownloads:true,serviceWorkers:o.sw?'allow':'block'});
 const p=await ctx.newPage();p.log=[];p.bytes=0;
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&!/GPU stall|WebGL|willReadFrequently/.test(m.text()))p.log.push(m.type()+': '+m.text().slice(0,200))});
 p.on('pageerror',e=>p.log.push('PAGEERROR: '+e.message.slice(0,300)));
 p.on('requestfailed',r=>p.log.push('REQFAIL: '+r.url().slice(-80)+' '+(r.failure()||{}).errorText));
 p.on('response',r=>{if(r.status()>=400)p.log.push('HTTP'+r.status()+' '+r.url().slice(-100))});
 if(path!==null){const t=Date.now();await p.goto(BASE+path,{timeout:90000,waitUntil:'load'});p.loadMs=Date.now()-t;}
 return {p,ctx};
}
const wait=(p,s)=>p.waitForTimeout(s*1000);
const shot=(p,n)=>p.screenshot({path:'/tmp/'+n+'.png',timeout:90000});
/* visible interactive elements + problems, per frame */
async function audit(f){return f.evaluate(()=>{
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')return null;for(let a=e;a;a=a.parentElement){const c=getComputedStyle(a);if(+c.opacity<0.05||c.display==='none'||a.hidden||a.inert)return null;}return r};
 const name=e=>(e.getAttribute('aria-label')||e.innerText||e.value||e.title||e.id||e.className||e.tagName).toString().replace(/\s+/g,' ').trim().slice(0,40);
 const out={small:[],covered:[],off:[],clipped:[],tiny:[],noname:[]};
 for(const e of document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=tab],summary')){
  const r=vis(e);if(!r)continue;
  let hit=r;if(e.matches('input[type=checkbox],input[type=radio]')){const l=e.closest('label');if(l)hit=l.getBoundingClientRect();}
  if(r.right<0||r.left>innerWidth||r.bottom<0||r.top>innerHeight){continue}
  if(hit.width<44||hit.height<44)out.small.push(name(e)+' '+Math.round(hit.width)+'x'+Math.round(hit.height));
  if(r.right>innerWidth+1||r.left<-1)out.off.push(name(e)+' x'+Math.round(r.left)+'..'+Math.round(r.right));
  const cx=Math.min(Math.max(r.left+r.width/2,0),innerWidth-1),cy=r.top+r.height/2;
  if(cy>0&&cy<innerHeight){const t=document.elementFromPoint(cx,cy);if(t&&t!==e&&!e.contains(t)&&!t.contains(e)&&!(t.closest('label')&&t.closest('label').contains(e))){
    // ignore items scrolled out of a scroll container
    let sc=false;for(let a=e.parentElement;a;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll|hidden/.test(s.overflow+s.overflowX+s.overflowY)){const q=a.getBoundingClientRect();if(cy<q.top||cy>q.bottom||cx<q.left||cx>q.right){sc=true;break}}}
    if(!sc)out.covered.push(name(e)+' <- '+(t.id||t.className&&t.className.toString().slice(0,30)||t.tagName)+' @'+Math.round(cx)+','+Math.round(cy));}}
  if(!(e.getAttribute('aria-label')||e.innerText||e.value||e.title||(e.labels&&e.labels.length)||e.getAttribute('aria-labelledby')))out.noname.push(e.id||e.outerHTML.slice(0,80));
 }
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const seen=new Set;
 while(n=w.nextNode()){const t=n.textContent.trim();if(!t)continue;const e=n.parentElement;if(seen.has(e)||e.closest('option,script,style'))continue;seen.add(e);const r=vis(e);if(!r||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
  const s=getComputedStyle(e),fs=parseFloat(s.fontSize);if(fs<12)out.tiny.push(t.slice(0,24)+' '+fs);
  if((e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&/hidden|clip/.test(s.overflow+s.overflowX))||(e.scrollHeight>e.clientHeight+4&&e.clientHeight>0&&/hidden|clip/.test(s.overflowY)))out.clipped.push(t.slice(0,60)+' ['+e.clientWidth+'/'+e.scrollWidth+']');
  else if(r.right>innerWidth+2)out.clipped.push('OFF:'+t.slice(0,60));
 }
 return out;
});}
const brief=a=>Object.entries(a).filter(([k,v])=>v.length).map(([k,v])=>k+'('+v.length+'): '+v.slice(0,12).join(' | ')).join('\n');
const text=(f,sel='body',n=1500)=>f.evaluate(([s,n])=>{const e=document.querySelector(s);return e?e.innerText.replace(/\n+/g,' / ').slice(0,n):null},[sel,n]);
const done=async()=>{if(browser)await browser.close()};
module.exports={open,wait,shot,audit,brief,text,done,BASE,VP};
