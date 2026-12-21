const {chromium}=require('playwright');
exports.launch=async(opts={})=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const ctx=await b.newContext({viewport:{width:opts.w||1366,height:opts.h||1024},hasTouch:!!opts.touch,deviceScaleFactor:1,reducedMotion:opts.reduced?'reduce':'no-preference'});
 const p=await ctx.newPage();
 const log=[];p.on('console',m=>{if(['error','warning'].includes(m.type()))log.push(m.type()+': '+m.text().slice(0,200))});
 p.on('pageerror',e=>log.push('PAGEERROR '+e.message.slice(0,200)));
 return {b,ctx,p,log};
};
exports.visible=async p=>p.evaluate(()=>{
 const out=[];
 for(const el of document.querySelectorAll('button,a,input,select,[role=button]')){
  const r=el.getBoundingClientRect();
  if(r.width<2||r.height<2||getComputedStyle(el).visibility==='hidden'||el.closest('[hidden]'))continue;
  const cs=getComputedStyle(el);if(cs.display==='none')continue;
  out.push([el.id||'',(el.getAttribute('aria-label')||el.title||el.textContent||'').trim().slice(0,40),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)].join('|'))
 }
 return out;
});
